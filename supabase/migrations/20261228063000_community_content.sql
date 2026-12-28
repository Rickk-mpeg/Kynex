-- 0.5.8 grupos: chat e feed privados; fotos RGB de tamanho fixo, sem metadados nem URLs públicas.
create table kynex_private.group_content (
 id bigint generated always as identity primary key,
 group_id uuid not null references kynex_private.community_groups on delete cascade,
 author uuid references kynex_private.members on delete cascade,
 kind text not null check(kind in ('message','post','comment')),
 parent_id bigint,
 request_id uuid not null,
 body text not null check(length(body)<=1000),
 activity text check(activity in ('Musculação','Corrida','Caminhada','Pedal')),
 picture bytea check(picture is null or octet_length(picture)=172800),
 created timestamptz not null default clock_timestamp(),
 removed boolean not null default false,
 unique(group_id,id),
 unique(group_id,author,request_id),
 foreign key(group_id,parent_id) references kynex_private.group_content(group_id,id) on delete cascade,
 check((kind='comment')=(parent_id is not null)),
 check(kind='post' or activity is null),
 check(kind<>'comment' or picture is null),
 check(removed or length(body)>0 or activity is not null or picture is not null)
);
create index group_content_pages on kynex_private.group_content(group_id,kind,id desc) where not removed;
create index group_content_thread on kynex_private.group_content(group_id,parent_id,id desc) where not removed;
create index group_content_by_author on kynex_private.group_content(author);
create table kynex_private.group_reactions (
 group_id uuid not null,
 post_id bigint not null,
 member_id uuid references kynex_private.members on delete cascade,
 primary key(group_id,post_id,member_id),
 foreign key(group_id,post_id) references kynex_private.group_content(group_id,id) on delete cascade
);
create index group_reactions_member on kynex_private.group_reactions(member_id);
create table kynex_private.group_receipts (
 group_id uuid not null,
 member_id uuid not null,
 seen bigint not null check(seen>0),
 primary key(group_id,member_id),
 foreign key(group_id,member_id) references kynex_private.group_members(group_id,member_id) on delete cascade
);
create table kynex_private.group_content_limits(
 account uuid references auth.users on delete cascade,
 day date,
 entries int not null default 0,
 photos int not null default 0,
 primary key(account,day)
);
-- Reports preserve text evidence and an image fingerprint, never distribute reported photos.
-- Review exclusively by the database operator until moderation tooling is implemented.
create table kynex_private.group_content_reports (
 id bigint generated always as identity primary key,
 group_id uuid references kynex_private.community_groups on delete set null,
 source_id bigint not null,
 reporter uuid references kynex_private.members on delete set null,
 author uuid references kynex_private.members on delete set null,
 kind text not null check(kind in ('message','post','comment')),
 reason text not null check(reason in ('harassment','inappropriate','spam','privacy','other')),
 evidence text not null,
 image_hash bytea,
 created timestamptz not null default clock_timestamp(),
 unique(source_id,reporter)
);
create index group_content_report_group on kynex_private.group_content_reports(group_id);
alter table kynex_private.group_content enable row level security;
alter table kynex_private.group_reactions enable row level security;
alter table kynex_private.group_receipts enable row level security;
alter table kynex_private.group_content_limits enable row level security;
alter table kynex_private.group_content_reports enable row level security;
revoke all on kynex_private.group_content,kynex_private.group_reactions,kynex_private.group_receipts,
 kynex_private.group_content_limits,kynex_private.group_content_reports from public,anon,authenticated;

create function kynex_private.content_visible(g_id uuid,m_id uuid,c kynex_private.group_content)
returns boolean language sql stable set search_path='' as $$
 select c.group_id=g_id and not c.removed and
   (c.author is null or not kynex_private.group_blocked(m_id,c.author))
   and (c.parent_id is null or exists(select from kynex_private.group_content p where p.id=c.parent_id
      and p.group_id=g_id and p.kind='post' and not p.removed
      and (p.author is null or not kynex_private.group_blocked(m_id,p.author))))
$$;

create or replace function kynex_private.group_summary(g_id uuid,m_id uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object('id',g.id,'name',g.name,'role',m.role,
   'unread',case when kynex_private.group_access(g_id,m_id) then
      (select count(*) from (select 1 from kynex_private.group_content c
        where c.group_id=g_id and c.kind='message' and c.author is distinct from m_id
        and c.id>coalesce((select r.seen from kynex_private.group_receipts r where r.group_id=g_id and r.member_id=m_id),0)
        and kynex_private.content_visible(g_id,m_id,c) limit 100) tail) else 0 end,
   'muted',m.muted,'chatMuted',m.chat_muted,'restricted',not kynex_private.group_access(g_id,m_id),
   'description',case when kynex_private.group_access(g_id,m_id) then g.description else '' end,
   'avatar',case when kynex_private.group_access(g_id,m_id) then g.avatar end))
 from kynex_private.community_groups g join kynex_private.group_members m on m.group_id=g.id
 where g.id=g_id and m.member_id=m_id
$$;

-- Sync invalidation independent of notification consent: no content or group ID leaves here.
create function kynex_private.group_content_signal(g_id uuid) returns void
language sql set search_path='' as $$
 insert into public.social_signal(owner)
 select m.account from kynex_private.group_members gm join kynex_private.members m on m.id=gm.member_id
 where gm.group_id=g_id and m.account is not null and kynex_private.group_access(g_id,gm.member_id)
 order by m.account
 on conflict(owner) do update set changed=clock_timestamp()
$$;

create function kynex_private.group_content_api(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('group_content',90); me uuid; gid uuid; role_name text;
 item kynex_private.group_content; parent_item kynex_private.group_content;
 item_id bigint; before_id bigint; parent_ref bigint; nonce uuid; content_kind text;
 message_body text; activity_name text; rgb text; photo_data bytea; reason_name text; enabled boolean;
 result jsonb; limit_row kynex_private.group_content_limits; target_account uuid;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>240000 then raise exception 'invalid_request';end if;
 select id into me from kynex_private.members where account=u;
 if me is null then raise exception 'unavailable';end if;
 gid:=(payload->>'group')::uuid;
 -- Serializa escritas com mudanças de membros e moderação; leituras não bloqueiam umas às outras.
 if action in ('chat','feed','comments','photo','post_photo') then
   perform 1 from kynex_private.community_groups where id=gid for share;
 else
   perform 1 from kynex_private.community_groups where id=gid for update;
 end if;
 if not found or not kynex_private.group_access(gid,me) then raise exception 'unavailable';end if;
 select m.role into role_name from kynex_private.group_members m where m.group_id=gid and m.member_id=me;
 if payload?'id' then item_id:=(payload->>'id')::bigint; end if;
 if action in ('photo','post_photo','comments','comment','react','delete','report','read') then
   select * into item from kynex_private.group_content c where c.group_id=gid and c.id=item_id;
   if not found or not kynex_private.content_visible(gid,me,item) then raise exception 'unavailable';end if;
 end if;
 if action in ('chat','feed','comments') then
   before_id:=(payload->>'before')::bigint;
   if action='comments' and item.kind<>'post' then raise exception 'unavailable';end if;
   content_kind:=case action when 'chat' then 'message' when 'feed' then 'post' else 'comment' end;
   select coalesce(jsonb_agg(to_jsonb(q) order by q.id desc),'[]') into result from (
    select c.id,c.body,c.created as "at",coalesce(m.alias,'Conta removida') as username,
      case when m.id=me or (exists(select from kynex_private.group_members gm
        where gm.member_id=m.id and gm.group_id=gid) and exists(select from kynex_private.pairs p
        where p.status='accepted' and m.id in(p.a,p.b) and me in(p.a,p.b)))
        then replace(encode(m.portrait,'base64'),E'\n','') end as avatar,
      coalesce(c.author=me,false) as mine,c.picture is not null as photo,c.activity,
      (select count(*) from kynex_private.group_reactions r
       where r.group_id=gid and r.post_id=c.id and not kynex_private.group_blocked(me,r.member_id)) as "reactionCount",
      exists(select from kynex_private.group_reactions r
       where r.group_id=gid and r.post_id=c.id and r.member_id=me) as reacted
    from kynex_private.group_content c left join kynex_private.members m on m.id=c.author
    where c.group_id=gid and c.kind=content_kind and (before_id is null or c.id<before_id)
      and (content_kind<>'comment' or c.parent_id=item_id)
      and kynex_private.content_visible(gid,me,c)
    order by c.id desc limit 30
   ) q;
   return result;
 elsif action in ('photo','post_photo') then
   if item.kind<>(case action when 'photo' then 'message' else 'post' end) or item.picture is null
      then raise exception 'unavailable';end if;
   return jsonb_build_object('rgb',replace(encode(item.picture,'base64'),E'\n',''));
 elsif action='read' then
   if item.kind<>'message' then raise exception 'unavailable';end if;
   insert into kynex_private.group_receipts as r(group_id,member_id,seen) values(gid,me,item_id)
    on conflict(group_id,member_id) do update set seen=excluded.seen where r.seen<excluded.seen;
   return '{"ok":true}';
 elsif action in ('send','post','comment') then
   content_kind:=case action when 'send' then 'message' else action end;
   nonce:=(payload->>'nonce')::uuid;
   if nonce is null then raise exception 'invalid_request';end if;
   message_body:=btrim(coalesce(payload->>'body',''));
   activity_name:=nullif(payload->>'activity','');
   rgb:=nullif(payload->>'photo','');
   if content_kind='comment' then
     if item.kind<>'post' or activity_name is not null or rgb is not null then raise exception 'invalid_request';end if;
     parent_ref:=item.id;
   end if;
   if length(message_body)>(case when content_kind='post' then 1000 else 500 end)
      or (content_kind<>'post' and activity_name is not null)
      or (activity_name is not null and activity_name not in ('Musculação','Corrida','Caminhada','Pedal'))
      or (rgb is not null and (length(rgb)<>230400 or rgb !~ '^[A-Za-z0-9+/]+$'))
      or (message_body='' and activity_name is null and rgb is null)
      then raise exception 'invalid_request';end if;
   if rgb is not null then photo_data:=decode(rgb,'base64');end if;
   if action='comment' then parent_item:=item; end if;
   select * into item from kynex_private.group_content c where c.group_id=gid and c.author=me and c.request_id=nonce;
   if found then
     if item.kind<>content_kind or item.parent_id is distinct from parent_ref then raise exception 'invalid_request';end if;
     return jsonb_build_object('ok',true,'id',item.id);
   end if;
   -- Guard row serializes all content calls for this account and limits media even if a group is deleted.
   insert into kynex_private.group_content_limits as l(account,day,entries,photos)
    values(u,(now() at time zone 'America/Sao_Paulo')::date,1,case when rgb is null then 0 else 1 end)
    on conflict(account,day) do update set entries=l.entries+1,photos=l.photos+excluded.photos
    returning * into limit_row;
   if limit_row.entries>150 or limit_row.photos>10 then raise exception 'rate_limit';end if;
   insert into kynex_private.group_content(group_id,author,kind,parent_id,request_id,body,activity,picture)
     values(gid,me,content_kind,parent_ref,nonce,message_body,activity_name,photo_data) returning id into item_id;
   perform kynex_private.group_content_signal(gid);
   if content_kind='message' then
     perform kynex_private.community_notify(m.account,'group_message','group_msg:'||item_id::text)
       from kynex_private.group_members g join kynex_private.members m on m.id=g.member_id
       where g.group_id=gid and g.member_id<>me and not g.chat_muted and kynex_private.group_access(gid,g.member_id);
   elsif content_kind='comment' and parent_item.author is distinct from me then
     select m.account into target_account from kynex_private.group_members g join kynex_private.members m on m.id=g.member_id
     where g.group_id=gid and g.member_id=parent_item.author and not g.muted and kynex_private.group_access(gid,g.member_id);
     perform kynex_private.community_notify(target_account,'comment','group_comment:'||item_id::text);
   end if;
   return jsonb_build_object('ok',true,'id',item_id);
 elsif action='react' then
   if item.kind<>'post' or (payload?'active' and jsonb_typeof(payload->'active') is distinct from 'boolean') then raise exception 'invalid_request';end if;
   enabled:=coalesce((payload->>'active')::boolean,true);
   if enabled then
     insert into kynex_private.group_reactions(group_id,post_id,member_id) values(gid,item_id,me) on conflict do nothing;
     if found then
       perform kynex_private.group_content_signal(gid);
       if item.author is distinct from me then
       select m.account into target_account from kynex_private.group_members g join kynex_private.members m on m.id=g.member_id
       where g.group_id=gid and g.member_id=item.author and not g.muted and kynex_private.group_access(gid,g.member_id);
       perform kynex_private.community_notify(target_account,'reaction','group_react:'||item_id::text||':'||me::text);
       end if;
     end if;
   else
     delete from kynex_private.group_reactions r where r.group_id=gid and r.post_id=item_id and r.member_id=me;
     if found then perform kynex_private.group_content_signal(gid);end if;
   end if;
   return '{"ok":true}';
 elsif action='delete' then
   if payload->>'type' is distinct from item.kind or
      (item.author is distinct from me and role_name not in ('owner','admin')) then raise exception 'unavailable';end if;
   -- An administrator cannot remove another administrator/owner's content.
   if item.author is distinct from me and role_name='admin' and exists(select from kynex_private.group_members m
     where m.group_id=gid and m.member_id=item.author and m.role in ('owner','admin')) then raise exception 'unavailable';end if;
   update kynex_private.group_content c set removed=true,body='',activity=null,picture=null
      where c.group_id=gid and (c.id=item_id or c.parent_id=item_id);
   delete from kynex_private.group_reactions r where r.group_id=gid and r.post_id=item_id;
   perform kynex_private.group_content_signal(gid);
   return '{"ok":true}';
 elsif action='report' then
   reason_name:=payload->>'reason';
   if payload->>'type' is distinct from item.kind or reason_name is null or
      reason_name not in ('harassment','inappropriate','spam','privacy','other') then raise exception 'invalid_request';end if;
   insert into kynex_private.group_content_reports(group_id,source_id,reporter,author,kind,reason,evidence,image_hash)
    values(gid,item_id,me,item.author,item.kind,reason_name,item.body,sha256(item.picture))
    on conflict(source_id,reporter) do nothing;
   return '{"ok":true}';
 else raise exception 'unavailable';end if;
end $$;

create function public.group_content(action text,payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$
 select kynex_private.group_content_api(action,payload)
$$;
revoke all on function kynex_private.group_content_signal(uuid),kynex_private.content_visible(uuid,uuid,kynex_private.group_content),
 kynex_private.group_content_api(text,jsonb),public.group_content(text,jsonb) from public,anon,authenticated;
grant execute on function kynex_private.group_content_api(text,jsonb),public.group_content(text,jsonb) to authenticated;
