-- 0.5.8: grupos privados, autorização exclusivamente pelo UUID de conta vinculado.
-- Limites iniciais conservadores para o piloto gratuito.
create table kynex_private.community_groups (
 id uuid primary key default gen_random_uuid(),
 creator uuid references kynex_private.members on delete set null,
 name text not null check(length(btrim(name)) between 3 and 60 and name !~ '[[:cntrl:]]'),
 description text not null default '' check(length(description)<=300 and description !~ '[[:cntrl:]]'),
 avatar text check(avatar is null or (length(avatar)=9216 and avatar ~ '^[A-Za-z0-9+/]+$')),
 created timestamptz not null default clock_timestamp(),
 member_limit int not null default 20 check(member_limit between 2 and 20),
 request_id uuid not null,
 unique(creator,request_id)
);
create table kynex_private.group_members (
 group_id uuid references kynex_private.community_groups on delete cascade,
 member_id uuid references kynex_private.members on delete cascade,
 role text not null check(role in ('owner','admin','member')),
 muted boolean not null default false,
 chat_muted boolean not null default false,
 joined timestamptz not null default clock_timestamp(),
 primary key(group_id,member_id)
);
create unique index group_one_owner on kynex_private.group_members(group_id) where role='owner';
create index group_members_by_member on kynex_private.group_members(member_id,group_id);
create table kynex_private.group_invites (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references kynex_private.community_groups on delete cascade,
 sender uuid not null references kynex_private.members on delete cascade,
 recipient uuid not null references kynex_private.members on delete cascade check(sender<>recipient),
 created timestamptz not null default clock_timestamp(),
 expires timestamptz not null default clock_timestamp()+interval '7 days',
 unique(group_id,recipient)
);
create index group_invites_by_recipient on kynex_private.group_invites(recipient,expires);
create index group_invites_by_sender on kynex_private.group_invites(sender);
create table kynex_private.group_reports (
 id uuid primary key default gen_random_uuid(),
 group_id uuid references kynex_private.community_groups on delete set null,
 subject_group uuid not null,
 reporter uuid references kynex_private.members on delete set null,
 reason text not null check(reason in ('harassment','inappropriate','spam','privacy','other')),
 created timestamptz not null default clock_timestamp(),
 unique(group_id,reporter)
);
alter table kynex_private.community_groups enable row level security;
alter table kynex_private.group_members enable row level security;
alter table kynex_private.group_invites enable row level security;
alter table kynex_private.group_reports enable row level security;
revoke all on kynex_private.community_groups,kynex_private.group_members,kynex_private.group_invites,kynex_private.group_reports from public,anon,authenticated;

create function kynex_private.group_blocked(a_id uuid,b_id uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from kynex_private.pairs p where p.status='blocked'
   and least(p.a,p.b)=least(a_id,b_id) and greatest(p.a,p.b)=greatest(a_id,b_id))
$$;
create function kynex_private.group_access(g_id uuid,m_id uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from kynex_private.group_members m where m.group_id=g_id and m.member_id=m_id)
 and not exists(select from kynex_private.group_members m
   where m.group_id=g_id and kynex_private.group_blocked(m_id,m.member_id))
$$;
create function kynex_private.group_invite_allowed(g_id uuid,from_id uuid,to_id uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from kynex_private.group_members m where m.group_id=g_id and m.member_id=from_id and m.role in ('owner','admin'))
 and kynex_private.group_access(g_id,from_id)
 and exists(select from kynex_private.pairs p where p.status='accepted'
   and least(p.a,p.b)=least(from_id,to_id) and greatest(p.a,p.b)=greatest(from_id,to_id))
 and not exists(select from kynex_private.group_members m
   where m.group_id=g_id and (m.member_id=to_id or kynex_private.group_blocked(to_id,m.member_id)))
$$;

-- Account deletion already cascades social membership. Preserve a group with other members,
-- selecting a deterministic successor (administrator first); delete empty groups only.
create function kynex_private.group_owner_departure()
returns trigger language plpgsql security definer set search_path='' as $$
declare successor uuid;
begin
 if old.role<>'owner' then return null;end if;
 if not exists(select from kynex_private.community_groups where id=old.group_id) then return null;end if;
 select member_id into successor from kynex_private.group_members
 where group_id=old.group_id order by (role='admin') desc,joined,member_id limit 1;
 if successor is null then
   delete from kynex_private.community_groups where id=old.group_id;
 else
   update kynex_private.group_members set role='owner' where group_id=old.group_id and member_id=successor;
 end if;
 return null;
end $$;
create trigger group_owner_departure after delete on kynex_private.group_members
 for each row execute function kynex_private.group_owner_departure();

create function kynex_private.group_summary(g_id uuid,m_id uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object('id',g.id,'name',case when kynex_private.group_access(g_id,m_id) then g.name else 'Grupo com acesso restrito' end,'role',m.role,'unread',0,'muted',m.muted,
   'restricted',not kynex_private.group_access(g_id,m_id),
   'description',case when kynex_private.group_access(g_id,m_id) then g.description else '' end,
   'avatar',case when kynex_private.group_access(g_id,m_id) then g.avatar end))
 from kynex_private.community_groups g join kynex_private.group_members m on m.group_id=g.id
 where g.id=g_id and m.member_id=m_id
$$;

create function kynex_private.group_api(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('groups',90);
 me uuid; gid uuid; peer uuid; g kynex_private.community_groups;
 inv kynex_private.group_invites; my_role text; peer_role text;
 title text; summary text; picture text; nonce uuid; result jsonb; reason text;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>16000 then raise exception 'invalid_request';end if;
 select id into me from kynex_private.members where account=u;
 if me is null then raise exception 'unavailable';end if;
 if action='group_list' then
   return jsonb_build_object('groups',coalesce((select jsonb_agg(kynex_private.group_summary(m.group_id,me) order by m.joined desc)
     from kynex_private.group_members m where m.member_id=me),'[]'),
     'invites',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',q.name,'expires',i.expires,'username',h.alias) order by i.created desc)
       from kynex_private.group_invites i join kynex_private.community_groups q on q.id=i.group_id
       join kynex_private.members h on h.id=i.sender where i.recipient=me and i.expires>now()
       and kynex_private.group_invite_allowed(i.group_id,i.sender,me)),'[]'));
 end if;
 if action in ('group_create','group_edit') then
   title:=btrim(payload->>'name'); summary:=coalesce(btrim(payload->>'description'),'');
   picture:=nullif(payload->>'avatar','');
   if title is null or length(title) not between 3 and 60 or title ~ '[[:cntrl:]]' or length(summary)>300 or summary ~ '[[:cntrl:]]'
      or (picture is not null and (length(picture)<>9216 or picture !~ '^[A-Za-z0-9+/]+$')) then raise exception 'invalid_request';end if;
 end if;
 if action='group_create' then
   nonce:=(payload->>'nonce')::uuid;
   if nonce is null then raise exception 'invalid_request';end if;
   select id into gid from kynex_private.community_groups where creator=me and request_id=nonce;
   if found then
     if not exists(select from kynex_private.group_members where group_id=gid and member_id=me) then raise exception 'unavailable';end if;
     return jsonb_build_object('id',gid);
   end if;
   if (select count(*) from kynex_private.group_members where member_id=me)>=20 then raise exception 'group_limit';end if;
   insert into kynex_private.community_groups(creator,name,description,avatar,request_id)
     values(me,title,summary,picture,nonce) returning id into gid;
   insert into kynex_private.group_members(group_id,member_id,role) values(gid,me,'owner');
   return jsonb_build_object('id',gid);
 end if;
 if action in ('group_accept','group_decline','group_cancel') then
   select * into inv from kynex_private.group_invites where id=(payload->>'invite')::uuid;
   if not found then raise exception 'unavailable';end if;
   gid:=inv.group_id;
 else
   gid:=(payload->>'group')::uuid;
 end if;
 -- Serialize membership, invitations, roles, and destructive group operations per group.
 select * into g from kynex_private.community_groups where id=gid for update;
 if not found then raise exception 'unavailable';end if;
 select m.role into my_role from kynex_private.group_members m where m.group_id=gid and m.member_id=me;
 if action in ('group_accept','group_decline','group_cancel') then
   select * into inv from kynex_private.group_invites where id=inv.id and group_id=gid for update;
   if not found then raise exception 'unavailable';end if;
   if action='group_cancel' then
     if my_role is null or (me<>inv.sender and my_role not in ('owner','admin')) then raise exception 'unavailable';end if;
   else
     if me<>inv.recipient then raise exception 'unavailable';end if;
     if action='group_accept' then
       if inv.expires<=now() or not kynex_private.group_invite_allowed(gid,inv.sender,me) then raise exception 'unavailable';end if;
       if (select count(*) from kynex_private.group_members where group_id=gid)>=g.member_limit
          or (select count(*) from kynex_private.group_members where member_id=me)>=20 then raise exception 'group_limit';end if;
       insert into kynex_private.group_members(group_id,member_id,role) values(gid,me,'member');
       perform kynex_private.community_notify(m.account,'group_membership','group_accept:'||inv.id::text)
         from kynex_private.members m where m.id=inv.sender;
     end if;
   end if;
   delete from kynex_private.group_invites where id=inv.id;
   return '{"ok":true}';
 end if;
 if my_role is null then raise exception 'unavailable';end if;
 if action='group_leave' then
   if my_role='owner' then raise exception 'transfer_required';end if;
   delete from kynex_private.group_members where group_id=gid and member_id=me;
   delete from kynex_private.group_invites where group_id=gid and sender=me;
   return '{"ok":true}';
 elsif action='group_delete' then
   if my_role<>'owner' then raise exception 'unavailable';end if;
   delete from kynex_private.community_groups where id=gid;
   return '{"ok":true}';
 elsif action='group_report' then
   reason:=payload->>'reason';
   if reason is null or reason not in ('harassment','inappropriate','spam','privacy','other') then raise exception 'invalid_request';end if;
   insert into kynex_private.group_reports(group_id,subject_group,reporter,reason) values(gid,gid,me,reason)
     on conflict(group_id,reporter) do nothing;
   return '{"ok":true}';
 elsif action='group_mute' then
   if jsonb_typeof(payload->'muted') is distinct from 'boolean' then raise exception 'invalid_request';end if;
   if payload ? 'scope' and coalesce(payload->>'scope','') not in ('activity','chat') then raise exception 'invalid_request';end if;
   update kynex_private.group_members set
     muted=case when payload->>'scope'='chat' then muted else (payload->>'muted')::boolean end,
     chat_muted=case when payload->>'scope'='activity' then chat_muted else (payload->>'muted')::boolean end
    where group_id=gid and member_id=me;
   return '{"ok":true}';
 end if;
 if not kynex_private.group_access(gid,me) then raise exception 'unavailable';end if;
 if action='group_block' then
   peer:=(payload->>'member')::uuid;
   if peer=me or not exists(select from kynex_private.group_members where group_id=gid and member_id=peer)
     then raise exception 'unavailable'; end if;
   insert into kynex_private.pairs(a,b,status) values(me,peer,'blocked')
    on conflict (least(a,b),greatest(a,b)) do update set status='blocked';
   return '{"ok":true}';
 elsif action='group_detail' then
   return kynex_private.group_summary(gid,me)||jsonb_build_object('limit',g.member_limit,
     'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.member_id,'username',s.alias,'role',m.role,'me',m.member_id=me)
        order by (m.role='owner') desc,(m.role='admin') desc,m.joined) from kynex_private.group_members m
        join kynex_private.members s on m.member_id=s.id where m.group_id=gid),'[]'),
     'sent',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',g.name,'username',s.alias,'expires',i.expires) order by i.created desc)
        from kynex_private.group_invites i join kynex_private.members s on s.id=i.recipient
        where i.group_id=gid and i.expires>now() and (i.sender=me or my_role in ('owner','admin'))
        and not kynex_private.group_blocked(me,i.recipient)),'[]'));
 elsif action='group_edit' then
   if my_role not in ('owner','admin') then raise exception 'unavailable';end if;
   update kynex_private.community_groups set name=title,description=summary,
     avatar=case when payload?'avatar' then picture else g.avatar end where id=gid;
 elsif action='group_invite' then
   if my_role not in ('owner','admin') then raise exception 'unavailable';end if;
   select m.id into peer from kynex_private.handles h join kynex_private.members m on m.account=h.account
     where h.handle=lower(btrim(payload->>'username'));
   if peer is null or not kynex_private.group_invite_allowed(gid,me,peer) then raise exception 'unavailable';end if;
   delete from kynex_private.group_invites where group_id=gid and expires<=now();
   if exists(select from kynex_private.group_invites where group_id=gid and recipient=peer) then return '{"ok":true}';end if;
   if (select count(*) from kynex_private.group_members where group_id=gid)+
      (select count(*) from kynex_private.group_invites where group_id=gid)>=g.member_limit then raise exception 'group_limit';end if;
   insert into kynex_private.group_invites(group_id,sender,recipient) values(gid,me,peer)
      on conflict(group_id,recipient) do nothing returning * into inv;
   if found then perform kynex_private.community_notify(m.account,'group_invite','group_invite:'||inv.id::text)
       from kynex_private.members m where m.id=peer;end if;
 elsif action in ('group_promote','group_demote','group_remove','group_transfer') then
   peer:=(payload->>'member')::uuid;
   if peer is null or peer=me then raise exception 'unavailable';end if;
   select m.role into peer_role from kynex_private.group_members m where m.group_id=gid and m.member_id=peer;
   if peer_role is null or peer_role='owner' then raise exception 'unavailable';end if;
   if action='group_remove' and (my_role='owner' or (my_role='admin' and peer_role='member')) then
     delete from kynex_private.group_members where group_id=gid and member_id=peer;
     delete from kynex_private.group_invites where group_id=gid and sender=peer;
   elsif action='group_promote' and my_role='owner' and peer_role='member' then
     update kynex_private.group_members set role='admin' where group_id=gid and member_id=peer;
   elsif action='group_demote' and my_role='owner' and peer_role='admin' then
     update kynex_private.group_members set role='member' where group_id=gid and member_id=peer;
     delete from kynex_private.group_invites where group_id=gid and sender=peer;
   elsif action='group_transfer' and my_role='owner' then
     update kynex_private.group_members set role='admin' where group_id=gid and member_id=me;
     update kynex_private.group_members set role='owner' where group_id=gid and member_id=peer;
   else raise exception 'unavailable';end if;
 else raise exception 'unavailable';end if;
 return '{"ok":true}';
end $$;
create function public.group_api(action text,payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.group_api(action,payload)
$$;
revoke all on function kynex_private.group_blocked(uuid,uuid),kynex_private.group_access(uuid,uuid),
 kynex_private.group_invite_allowed(uuid,uuid,uuid),kynex_private.group_owner_departure(),
 kynex_private.group_summary(uuid,uuid),kynex_private.group_api(text,jsonb),public.group_api(text,jsonb)
 from public,anon,authenticated;
grant execute on function kynex_private.group_api(text,jsonb),public.group_api(text,jsonb) to authenticated;
