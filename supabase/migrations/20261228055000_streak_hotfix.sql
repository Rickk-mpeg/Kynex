-- 0.5.7 hotfix: reconstruct only verified recorded activity days, without changing private sync consent.
create function kynex_private.activity_day(entity text, body jsonb) returns date
language plpgsql stable security definer set search_path='' as $$
declare w jsonb; e jsonb; finished timestamptz; d date; qualifying boolean:=false;
begin
 if entity='tracks' then
   w:=(body->>'summary')::jsonb;
   if not coalesce((w->>'elapsed')::bigint>=60000 and (w->>'pointCount')::int>=2 and
     (w->>'meters')::numeric>=50 and w->>'status'='review' and w->>'sport' in ('Pedal','Caminhada','Corrida')
     and coalesce(w->>'valid','true')='true',false) then return null;end if;
 elsif entity='strength_records' and body->>'kind'='history' then
   w:=(body->>'payload')::jsonb;
   if jsonb_typeof(w->'entries') is distinct from 'array' then return null;end if;
   for e in select * from jsonb_array_elements(w->'entries') loop
     if jsonb_typeof(e->'logs')='array' and coalesce(nullif(e->>'minimum',''),'1') ~ '^0?[1-9]$|^[1-9][0-9]$' then
       if (select count(*) from jsonb_array_elements(e->'logs') l where l->'done'='true')>=coalesce(nullif(e->>'minimum',''),'1')::int then
         qualifying:=true;exit;
       end if;
     end if;
   end loop;
   if not qualifying then return null;end if;
 else return null;end if;
 if w->>'id' is null or w->>'id' is distinct from body->>'id' or w->>'started' is null or w->>'ended' is null
    or (w->>'started')::bigint>(w->>'ended')::bigint then return null;end if;
 finished:=to_timestamp((w->>'ended')::double precision/1000);
 if finished>now()+interval '5 minutes' then return null;end if;
 d:=(finished at time zone 'America/Sao_Paulo')::date;
 if d>(now() at time zone 'America/Sao_Paulo')::date then return null;end if;
 return d;
 exception when data_exception then return null;
end $$;
revoke all on function kynex_private.activity_day(text,jsonb) from public,anon,authenticated;

create or replace function kynex_private.on_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare pid uuid; d date;
begin
 d:=kynex_private.activity_day(new.kind,new.body);
 if d is null then return null;end if;
 insert into kynex_private.participation values(new.owner,d) on conflict do nothing;
 for pid in select p.id from kynex_private.pairs p join kynex_private.members m on m.id in(p.a,p.b)
   where m.account=new.owner and p.duo and p.status='accepted' and (p.automatic_from is null or p.automatic_from<=d)
   order by p.id loop
   perform kynex_private.refresh_duo(pid);
 end loop;
 return null;
end $$;
revoke all on function kynex_private.on_activity() from public,anon,authenticated;
create or replace trigger duo_restored_activity after update of body on kynex_private.records
 for each row when (new.body is not null and old.body is distinct from new.body and new.kind in ('strength_records','tracks'))
 execute function kynex_private.on_activity();

-- Rebuild from existing records, without re-upload or exposing the content to friends.
insert into kynex_private.participation(owner,day)
 select distinct r.owner,d.day from kynex_private.records r
 cross join lateral (select kynex_private.activity_day(r.kind,r.body) as day) d
 where r.kind in ('strength_records','tracks') and r.body is not null and d.day is not null
 on conflict do nothing;
do $$ declare pid uuid;begin
 for pid in select id from kynex_private.pairs where duo and status='accepted' order by id loop
   perform kynex_private.refresh_duo(pid);
 end loop;
end $$;
