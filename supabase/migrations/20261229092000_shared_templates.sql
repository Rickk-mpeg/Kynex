-- Cópia explicitamente compartilhada: não inclui histórico, notas, protocolo, carga ou IDs privados.
alter table kynex_private.messages add column shared_ficha jsonb;
alter table kynex_private.messages add check(shared_ficha is null or (picture is null and body='Ficha compartilhada'));
-- Limite diário por conta, independente da remoção de amizades. Linhas antigas são removidas ao enviar.
create table kynex_private.ficha_limits(
 account uuid references auth.users on delete cascade,
 day date,
 sends int not null check(sends between 1 and 10),
 primary key(account,day)
);
alter table kynex_private.ficha_limits enable row level security;
revoke all on kynex_private.ficha_limits from public,anon,authenticated;
create function kynex_private.valid_shared_ficha(doc jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare e jsonb; ident text; seen text[]:='{}';
begin
 if jsonb_typeof(doc) is distinct from 'object' or octet_length(doc::text)>20000
   or doc-'format'-'version'-'name'-'entries'<>'{}'::jsonb
   or doc->>'format' is distinct from 'kynex-ficha' or doc->'version' is distinct from '1'::jsonb
   or jsonb_typeof(doc->'name') is distinct from 'string' or length(btrim(doc->>'name')) not between 1 and 80
   or jsonb_typeof(doc->'entries') is distinct from 'array' then return false;end if;
 if jsonb_array_length(doc->'entries') not between 1 and 60 then return false;end if;
 for e in select value from jsonb_array_elements(doc->'entries') loop
   if jsonb_typeof(e) is distinct from 'object'
     or e-'exerciseId'-'method'-'sets'-'minimum'-'plannedReps'-'plannedSeconds'-'rest'<>'{}'::jsonb
     or exists(select from unnest(array['exerciseId','method','sets','minimum','plannedReps','plannedSeconds','rest']) fields(k)
       where jsonb_typeof(e->k) is distinct from 'string') then return false;end if;
   ident:=e->>'exerciseId';
   if ident=any(seen) or ident not in ('73','75','76','83','84','91','92','95','135','171','197','257','272','348','Pushups','Bodyweight_Squat','Leg_Press','Leg_Extensions','Lying_Leg_Curls','Barbell_Deadlift','Dumbbell_Lunges','Glute_Kickback','Dumbbell_Shoulder_Press','One-Arm_Dumbbell_Row','Wide-Grip_Lat_Pulldown','Reverse_Crunch','Triceps_Pushdown','Standing_Calf_Raises','Calf_Raises_-_With_Bands','seated_curl','standing_curl','cable_curl_leg','bridge','row_cable','row_machine','assisted_pull','chest_press','press_machine','raise_cable','triceps_overhead','biceps_cable','calf_seated','cable_crunch','floor_calf_raise','side_plank','forearm_plank','side_lying_abduction','side_lying_adduction','dumbbell_shrug','dumbbell_wrist_curl','bird_dog','band_pull_apart','wall_push_up')
     or e->>'method' not in ('Tradicional','Drop Set','3/7','Bi-set','Pirâmide')
     or e->>'sets' !~ '^([1-9][0-9]?)?$' or e->>'minimum' !~ '^([1-9][0-9]?)?$'
     or (e->>'sets'<>'' and e->>'minimum'<>'' and (e->>'minimum')::int>(e->>'sets')::int)
     or length(e->>'plannedReps')>40 or e->>'plannedReps' !~ '^([1-9][0-9]{0,4}([[:space:]]*(-|–|—|a|até)[[:space:]]*[1-9][0-9]{0,4})?)?$'
     or e->>'plannedSeconds' !~ '^([1-9][0-9]{0,4})?$' or e->>'rest' !~ '^[0-9]{0,4}$'
     then return false;end if;
   seen:=array_append(seen,ident);
 end loop;
 return true;
end $$;
revoke all on function kynex_private.valid_shared_ficha(jsonb) from public,anon,authenticated;

create function kynex_private.shared_ficha(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('shared_ficha',10); me uuid; pid uuid;
 nonce uuid; existing kynex_private.messages; doc jsonb; today date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>21000 then raise exception 'invalid_request';end if;
 pid:=(payload->>'pair')::uuid;
 if action='send' then perform kynex_private.guard('social',120);end if;
 select id into me from kynex_private.members where account=u for update;
 perform 1 from kynex_private.pairs where id=pid and me in(a,b) and status='accepted' for update;
 if not found then raise exception 'unavailable';end if;
 if action='send' then
   nonce:=(payload->>'nonce')::uuid;
   doc:=payload->'ficha';
   if nonce is null or not kynex_private.valid_shared_ficha(doc) then raise exception 'invalid_request';end if;
   select * into existing from kynex_private.messages where sender=me and request_id=nonce;
   if found then
     if existing.pair<>pid or existing.shared_ficha is distinct from doc then raise exception 'invalid_request';end if;
     return jsonb_build_object('id',existing.id);
   end if;
   delete from kynex_private.ficha_limits where account=u and day<today;
   insert into kynex_private.ficha_limits as quota(account,day,sends) values(u,today,1)
     on conflict(account,day) do update set sends=quota.sends+1 where quota.sends<10;
   if not found then raise exception 'rate_limit';end if;
   perform kynex_private.community('send',pid,'Ficha compartilhada',nonce);
   update kynex_private.messages set shared_ficha=doc where pair=pid and sender=me and request_id=nonce returning * into existing;
   if not found then raise exception 'unavailable';end if;
   return jsonb_build_object('id',existing.id);
 elsif action='read' then
   select shared_ficha into doc from kynex_private.messages where pair=pid and id=(payload->>'id')::bigint;
   if doc is null then raise exception 'unavailable';end if;
   return doc;
 end if;
 raise exception 'invalid_request';
end $$;
create function public.shared_ficha(action text,payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.shared_ficha(action,payload)
$$;
revoke all on function kynex_private.shared_ficha(text,jsonb),public.shared_ficha(text,jsonb) from public,anon;
grant execute on function kynex_private.shared_ficha(text,jsonb),public.shared_ficha(text,jsonb) to authenticated;

create or replace function kynex_private.chat_inbox(expected uuid, conversation uuid, older_than bigint, through_id bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 page jsonb:=kynex_private.inbox(expected,conversation,older_than,through_id);
 me uuid; other uuid; last_received bigint; quotes jsonb; fichas jsonb;
 mine kynex_private.chat_preferences; theirs kynex_private.chat_preferences;
begin
 if conversation is null then return page;end if;
 select id into me from kynex_private.members where account=expected;
 select case when a=me then b else a end into other from kynex_private.pairs
   where id=conversation and me in(a,b) and status='accepted';
 if not found then raise exception 'unavailable';end if;
 if through_id is not null then
   select id into last_received from kynex_private.messages
     where pair=conversation and id<=through_id and sender=other order by id desc limit 1;
   update kynex_private.chat_preferences set shared_seen=last_received
     where pair=conversation and member=me and share_reads and coalesce(shared_seen,0)<last_received;
   if found then perform kynex_private.chat_signal(other);end if;
 end if;
 select * into mine from kynex_private.chat_preferences where pair=conversation and member=me;
 select * into theirs from kynex_private.chat_preferences where pair=conversation and member=other;
 select coalesce(jsonb_object_agg(q.id,jsonb_build_object('id',m.id,'mine',m.sender=me,
   'body',left(m.body,100))),'{}') into quotes from (
   select id,reply_to from kynex_private.messages where pair=conversation
     and (older_than is null or id<older_than) and (through_id is null or id<=through_id)
     order by id desc limit 50
 ) q join kynex_private.messages m on m.id=q.reply_to and m.pair=conversation;
 select coalesce(jsonb_agg(q.id),'[]') into fichas from (
   select id,shared_ficha from kynex_private.messages where pair=conversation
     and (older_than is null or id<older_than) and (through_id is null or id<=through_id)
     order by id desc limit 50
 ) q where q.shared_ficha is not null;
 return page||jsonb_build_object('fichas',fichas,'replies',quotes,'chat',jsonb_build_object(
   'muted',coalesce(mine.muted,false),'shareReads',coalesce(mine.share_reads,false),
   'shareTyping',coalesce(mine.share_typing,false),'seen',theirs.shared_seen,
   'typingMs',greatest(0,least(6000,coalesce(floor(extract(epoch from (theirs.typing_until-clock_timestamp()))*1000),0)))));
end $$;
