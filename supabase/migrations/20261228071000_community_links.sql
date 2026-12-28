-- Os identificadores de destino são resolvidos somente ao abrir o aviso.
-- Nunca devolver event_key, que pode conter a identidade de outra pessoa.
create function kynex_private.notice_target(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('community',90); me uuid; gid uuid; eid uuid;
 n kynex_private.community_notices; source text; ref text; area text;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>128
    or jsonb_typeof(payload->'id') is distinct from 'number' then raise exception 'invalid_request';end if;
 select id into me from kynex_private.members where account=u;
 select * into n from kynex_private.community_notices where id=(payload->>'id')::bigint and owner=u;
 if not found or me is null then return '{}';end if;
 source:=split_part(n.event_key,':',1);
 ref:=split_part(n.event_key,':',2);
 if source='event' and n.kind='group_event' then
   select e.group_id,e.id into gid,eid from kynex_private.group_events e
     where e.id=ref::uuid and e.starts_at>=now()-interval '30 days';
   area:='agenda';
 elsif source in ('group_msg','group_comment','group_react') then
   select c.group_id into gid from kynex_private.group_content c
     where c.id=ref::bigint and kynex_private.content_visible(c.group_id,me,c);
   area:=case when source='group_msg' then 'chat' else 'feed' end;
 elsif source='joined' and n.kind='group_membership' then
   gid:=ref::uuid;
 end if;
 if gid is null or not kynex_private.group_access(gid,me) then return '{}';end if;
 return jsonb_strip_nulls(jsonb_build_object('grupo',gid,'area',area,'evento',eid));
end $$;
create or replace function public.community_api(action text,payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select case when action='destination' then kynex_private.notice_target(payload)
   when action='message_report' then kynex_private.message_report(payload)
   else kynex_private.community_api(action,payload) end
$$;

-- O convite é consumido no aceite. Guardar a referência ao grupo só no aviso privado.
create function kynex_private.membership_notice() returns trigger
language plpgsql set search_path='' as $$
declare gid uuid;
begin
 select i.group_id into gid from kynex_private.group_invites i
 join kynex_private.members m on m.id=i.sender and m.account=new.owner
 join kynex_private.group_members gm on gm.member_id=m.id and gm.group_id=i.group_id
 where i.id=split_part(new.event_key,':',2)::uuid and not gm.muted
   and kynex_private.group_access(i.group_id,m.id);
 if gid is null then return null;end if;
 new.event_key:='joined:'||gid::text||':'||new.event_key;
 return new;
end $$;
create trigger membership_notice before insert on kynex_private.community_notices
 for each row when (new.kind='group_membership' and new.event_key like 'group_accept:%')
 execute function kynex_private.membership_notice();

-- Permitir foco mesmo se o evento estiver além da primeira página.
create function kynex_private.focus_event(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('group_event',60); me uuid; gid uuid; focused jsonb;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>256 then raise exception 'invalid_request';end if;
 gid:=(payload->>'group')::uuid;
 select id into me from kynex_private.members where account=u;
 if me is null or not kynex_private.group_access(gid,me) then raise exception 'unavailable';end if;
 select jsonb_build_object('id',e.id,'title',e.title,'description',e.description,'starts',e.starts_at,
    'zone',e.zone,'duration',e.duration,'canceled',e.cancelled,'editable',e.creator=me or gm.role in ('owner','admin'),
    'answer',(select a.response from kynex_private.group_attendance a where a.event_id=e.id and a.member_id=me),
    'going',(select count(*) from kynex_private.group_attendance a where a.event_id=e.id and a.response='going'
      and kynex_private.group_access(gid,a.member_id)))
 into focused from kynex_private.group_events e join kynex_private.group_members gm on gm.group_id=e.group_id and gm.member_id=me
 where e.id=(payload->>'id')::uuid and e.group_id=gid and e.starts_at>=now()-interval '30 days';
 return case when focused is null then '[]'::jsonb else jsonb_build_array(focused) end;
end $$;
create or replace function public.group_events(action text,payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select case when action='event_focus' then kynex_private.focus_event(payload)
   else kynex_private.group_event_api(action,payload) end
$$;
-- Mesmo sem notificações, sinalizar a revogação para que a aba aberta refaça a autorização.
create function kynex_private.group_departure_signal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.social_signal(owner)
 select m.account from kynex_private.members m where m.id=old.member_id and m.account is not null
 on conflict(owner) do update set changed=clock_timestamp();
 return null;
end $$;
create trigger group_departure_signal after delete on kynex_private.group_members
 for each row execute function kynex_private.group_departure_signal();

revoke all on function kynex_private.membership_notice(),kynex_private.group_departure_signal(),
 kynex_private.notice_target(jsonb),kynex_private.focus_event(jsonb) from public,anon,authenticated;
grant execute on function kynex_private.notice_target(jsonb),kynex_private.focus_event(jsonb) to authenticated;

-- O nome editável também é privado após bloqueio.
create or replace function kynex_private.group_summary(g_id uuid,m_id uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object('id',g.id,'name',case when kynex_private.group_access(g_id,m_id) then g.name else 'Grupo com acesso restrito' end,'role',m.role,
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
