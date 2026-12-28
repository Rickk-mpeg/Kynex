-- Agenda coletiva independente. Não cria atividades privadas, créditos ou ofensivas.
create table kynex_private.group_events (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references kynex_private.community_groups on delete cascade,
 creator uuid references kynex_private.members on delete set null,
 title text not null check(length(title) between 3 and 100 and title !~ '[[:cntrl:]]'),
 description text not null default '' check(length(description)<=400 and description !~ '[[:cntrl:]]'),
 starts_at timestamptz not null,
 zone text not null check(length(zone) between 1 and 80),
 duration integer check(duration between 1 and 720),
 cancelled boolean not null default false,
 request_id uuid not null,
 unique(group_id,creator,request_id),
 updated timestamptz not null default clock_timestamp()
);
create index group_events_date on kynex_private.group_events(group_id,starts_at,id);
create table kynex_private.group_attendance (
 event_id uuid references kynex_private.group_events on delete cascade,
 member_id uuid references kynex_private.members on delete cascade,
 response text not null check(response in ('going','maybe','no')),
 primary key(event_id,member_id)
);
create index attendance_member on kynex_private.group_attendance(member_id);
alter table kynex_private.group_events enable row level security;
alter table kynex_private.group_attendance enable row level security;
revoke all on kynex_private.group_events,kynex_private.group_attendance from public,anon,authenticated;

-- Remove a resposta de quem deixou ou foi removido. Voltar ao grupo exige novo aceite.
create function kynex_private.group_attendance_departure()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from kynex_private.group_attendance a using kynex_private.group_events e
 where a.event_id=e.id and e.group_id=old.group_id and a.member_id=old.member_id;
 return null;
end $$;
create trigger group_attendance_departure after delete on kynex_private.group_members
 for each row execute function kynex_private.group_attendance_departure();

create function kynex_private.group_event_api(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('group_event',60);
 me uuid; gid uuid; eventid uuid; role_name text;
 e kynex_private.group_events;
 event_title text; event_description text; event_zone text;
 local_start timestamp; instant timestamptz; minutes integer; response text; nonce uuid;
 cursor_start timestamptz; cursor_event uuid; output jsonb;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>4000 then raise exception 'invalid_request';end if;
 select id into me from kynex_private.members where account=u;
 gid:=(payload->>'group')::uuid;
 if me is null or not kynex_private.group_access(gid,me) then raise exception 'unavailable';end if;
 -- Lock membership operations for writes; recheck access after waiting.
 if action<>'event_list' then
   perform 1 from kynex_private.community_groups where id=gid for update;
   if not kynex_private.group_access(gid,me) then raise exception 'unavailable';end if;
 end if;
 select m.role into role_name from kynex_private.group_members m where m.group_id=gid and m.member_id=me;
 if action='event_list' then
   cursor_start:=(payload->>'afterStart')::timestamptz;
   cursor_event:=(payload->>'afterId')::uuid;
   if (cursor_start is null)<>(cursor_event is null) then raise exception 'invalid_request';end if;
   select coalesce(jsonb_agg(to_jsonb(v) order by v.starts,v.id),'[]') into output from (
     select ev.id,ev.title,ev.description,ev.starts_at as starts,ev.zone,ev.duration,ev.cancelled as canceled,
       (ev.creator=me or role_name in ('owner','admin')) as editable,
       (select a.response from kynex_private.group_attendance a where a.event_id=ev.id and a.member_id=me) as answer,
       (select count(*) from kynex_private.group_attendance a where a.event_id=ev.id and a.response='going' and kynex_private.group_access(gid,a.member_id)) as going,
       (select jsonb_build_object(
           'going',count(*) filter(where a.response='going'),
           'maybe',count(*) filter(where a.response='maybe'),
           'declined',count(*) filter(where a.response='no'))
        from kynex_private.group_attendance a where a.event_id=ev.id
         and kynex_private.group_access(gid,a.member_id)) as attendance
     from kynex_private.group_events ev where ev.group_id=gid
       and ev.starts_at>=now()-interval '30 days'
       and (cursor_start is null or (ev.starts_at,ev.id)>(cursor_start,cursor_event))
     order by ev.starts_at,ev.id limit 20
   ) v;
   return output;
 end if;
 if action in ('event_create','event_edit') then
   event_title:=btrim(payload->>'title'); event_description:=coalesce(btrim(payload->>'description'),'');
   event_zone:=payload->>'zone';
   if event_title is null or length(event_title) not between 3 and 100 or event_title ~ '[[:cntrl:]]'
      or length(event_description)>400 or event_description ~ '[[:cntrl:]]'
      or event_zone is null or length(event_zone)>80
      or not exists(select from pg_catalog.pg_timezone_names t where t.name=event_zone)
      or payload->>'local' is null or payload->>'local' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'
   then raise exception 'invalid_request';end if;
   local_start:=(payload->>'local')::timestamp;
   instant:=local_start at time zone event_zone;
   if instant at time zone event_zone<>local_start or instant<now()-interval '1 day' or instant>now()+interval '2 years' then raise exception 'invalid_request';end if;
   minutes:=(payload->>'duration')::integer;
   if minutes is not null and minutes not between 1 and 720 then raise exception 'invalid_request';end if;
 end if;
 if action='event_create' then
   nonce:=(payload->>'nonce')::uuid;
   if nonce is null then raise exception 'invalid_request';end if;
   select id into eventid from kynex_private.group_events where group_id=gid and creator=me and request_id=nonce;
   if found then return jsonb_build_object('id',eventid);end if;
   if (select count(*) from kynex_private.group_events where group_id=gid and starts_at>=now()-interval '30 days')>=200 then raise exception 'group_limit';end if;
   insert into kynex_private.group_events(group_id,creator,title,description,starts_at,zone,duration,request_id)
     values(gid,me,event_title,event_description,instant,event_zone,minutes,nonce) returning * into e;
 else
   select * into e from kynex_private.group_events where id=(payload->>'id')::uuid and group_id=gid for update;
   if not found then raise exception 'unavailable';end if;
   if action='event_answer' then
     response:=payload->>'answer';
     if e.cancelled or e.starts_at<now() or response is null or response not in ('going','maybe','no') then raise exception 'invalid_request';end if;
     insert into kynex_private.group_attendance(event_id,member_id,response) values(e.id,me,response)
       on conflict(event_id,member_id) do update set response=excluded.response;
     return '{"ok":true}';
   end if;
   if e.creator is distinct from me and role_name not in ('owner','admin') then raise exception 'unavailable';end if;
   if action='event_cancel' then
     if e.cancelled then return '{"ok":true}';end if;
     update kynex_private.group_events ev set cancelled=true,updated=clock_timestamp() where ev.id=e.id returning * into e;
   elsif action='event_edit' then
     if e.cancelled then raise exception 'unavailable';end if;
     update kynex_private.group_events ev set title=event_title,description=event_description,
       starts_at=instant,zone=event_zone,duration=minutes,updated=clock_timestamp() where ev.id=e.id returning * into e;
   else raise exception 'invalid_request';end if;
 end if;
 -- Informações genéricas, sem localização, presença, título ou descrição.
 perform kynex_private.community_notify(m.account,'group_event','event:'||e.id::text||':'||e.updated::text)
 from kynex_private.group_members gm join kynex_private.members m on m.id=gm.member_id
 where gm.group_id=gid and gm.member_id<>me and not gm.muted and kynex_private.group_access(gid,gm.member_id);
 return jsonb_build_object('id',e.id);
end $$;
create function public.group_events(action text,payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.group_event_api(action,payload)
$$;
revoke all on function kynex_private.group_attendance_departure(),kynex_private.group_event_api(text,jsonb),public.group_events(text,jsonb) from public,anon,authenticated;
grant execute on function kynex_private.group_event_api(text,jsonb),public.group_events(text,jsonb) to authenticated;
