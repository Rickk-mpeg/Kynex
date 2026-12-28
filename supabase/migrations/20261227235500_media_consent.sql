-- Mantém clientes antigos; a 0.5.7 exige consentimento explícito por aparelho.
create function kynex_private.exchange(expected uuid, after_rev bigint, changes jsonb, include_photos boolean, include_routes boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('sync',120); item jsonb; old kynex_private.records;
 k text; ident text; candidate jsonb; accepted jsonb:='[]'; conflicts jsonb:='[]'; page jsonb;
begin
 if u is distinct from expected or after_rev is null or after_rev<0 or jsonb_typeof(changes) is distinct from 'array'
    or jsonb_array_length(changes)>64 or octet_length(changes::text)>3200000 then raise exception 'invalid_request';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 for item in select * from jsonb_array_elements(changes) loop
   k:=item->>'kind';ident:=item->>'key';candidate:=nullif(item->'body','null'::jsonb);
   if (k='pictures' and include_photos is not true) or (k='routes' and include_routes is not true)
     then raise exception 'media_disabled';end if;
   if (item->>'base') is null or not item?'body' then raise exception 'invalid_request';end if;
   select * into old from kynex_private.records where owner=u and kind=k and key=ident;
   if old.rev is not null and old.body is not distinct from candidate then
     null; -- idempotent retry, including a tombstone
   elsif coalesce(old.rev,0)<>(item->>'base')::bigint or
      (old.rev is not null and (k in ('tracks','xp_transactions','training_plan_versions','training_plan_sessions')
      or (k='strength_records' and old.body->>'kind' in ('history','template')))) then
     conflicts:=conflicts||jsonb_build_array(jsonb_build_object('kind',k,'key',ident,'rev',old.rev));
     continue;
   else
     insert into kynex_private.records(owner,kind,key,body) values(u,k,ident,candidate)
      on conflict(owner,kind,key) do update set body=excluded.body,rev=excluded.rev returning * into old;
   end if;
   accepted:=accepted||jsonb_build_array(jsonb_build_object('kind',k,'key',ident,'rev',old.rev));
 end loop;
 select coalesce(jsonb_agg(to_jsonb(s) order by rev),'[]') into page from
 (select kind,key,body,rev from kynex_private.records where owner=u and rev>after_rev
   and (kind<>'pictures' or include_photos is true)
   and (kind<>'routes' or include_routes is true)
   order by rev limit 32) s;
 return jsonb_build_object('owner',u,'accepted',accepted,'conflicts',conflicts,'page',page);
end $$;
create function public.cloud_exchange(expected uuid, after_rev bigint, changes jsonb,
  include_photos boolean, include_routes boolean)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.exchange(expected,after_rev,changes,include_photos,include_routes)
$$;
revoke all on function kynex_private.exchange(uuid,bigint,jsonb,boolean,boolean),
 public.cloud_exchange(uuid,bigint,jsonb,boolean,boolean) from public,anon;
grant execute on function kynex_private.exchange(uuid,bigint,jsonb,boolean,boolean),
 public.cloud_exchange(uuid,bigint,jsonb,boolean,boolean) to authenticated;
