-- Keep the legacy member UUID, pair IDs and dependent rows during conversion.
alter table kynex_private.members add column account uuid unique references auth.users on delete cascade;
create table kynex_private.handles(
 account uuid primary key references auth.users on delete cascade,
 handle text not null unique check(handle ~ '^[a-z][a-z0-9_]{2,23}$'
 and handle not in ('admin','administrator','administrador','moderador','kynex','suporte','support','root','system','sistema','oficial','staff','security','help','null','undefined')));
create table kynex_private.limits(
 account uuid references auth.users on delete cascade, bucket text, minute timestamptz,
 uses integer not null,primary key(account,bucket));
alter table kynex_private.handles enable row level security;
alter table kynex_private.limits enable row level security;
revoke all on kynex_private.handles,kynex_private.limits from public,anon,authenticated;

create function kynex_private.guard(bucket_name text, maximum int) returns uuid
language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); n int;
begin
 if u is null or not exists(select from auth.users where id=u and email_confirmed_at is not null)
 then raise exception 'invalid_session'; end if;
 insert into kynex_private.limits as l values(u,bucket_name,date_trunc('minute',now()),1)
 on conflict(account,bucket) do update set minute=excluded.minute,
 uses=case when l.minute=excluded.minute then l.uses+1 else 1 end returning uses into n;
 if n>maximum then raise exception 'rate_limit'; end if;
 return u;
end $$;
revoke all on function kynex_private.guard(text,int) from public,anon,authenticated;

create function kynex_private.identity(op text, candidate text, legacy text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('identity',30); h text:=lower(btrim(candidate));
 previous text; m uuid;
begin
 select handle into previous from kynex_private.handles where account=u;
 if op='get' then return jsonb_build_object('handle',previous);end if;
 if h is null or h !~ '^[a-z][a-z0-9_]{2,23}$' or h in
 ('admin','administrator','administrador','moderador','kynex','suporte','support','root','system','sistema','oficial','staff','security','help','null','undefined')
 then return '{"error":"invalid_handle"}';end if;
 if op='available' then return jsonb_build_object('available',not exists(select from kynex_private.handles where handle=h));end if;
 if op not in ('claim','connect') or op is null then raise exception 'invalid_request';end if;
 if previous is null then
   insert into kynex_private.handles values(u,h) on conflict do nothing;
   if not found then return '{"error":"taken"}';end if;
 elsif h<>previous then return '{"error":"taken"}';end if;
 if op='connect' then
   select id into m from kynex_private.members where account=u;
   if m is null and legacy is not null then
     if legacy !~ '^[a-f0-9]{64}$' then raise exception 'invalid_session';end if;
     update kynex_private.members set account=u,alias=h,discoverable=false,
       digest=sha256(convert_to(gen_random_uuid()::text,'UTF8'))
       where account is null and digest=sha256(convert_to(legacy,'UTF8')) returning id into m;
     if m is null then raise exception 'invalid_session'; end if;
   elsif m is null then
     insert into kynex_private.members(account,alias,digest)
      values(u,h,sha256(convert_to(gen_random_uuid()::text,'UTF8')));
   end if;
 end if;
 return jsonb_build_object('handle',h);
end $$;
create function public.account_identity(op text,candidate text default '',legacy text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.identity(op,candidate,legacy)
$$;
grant usage on schema kynex_private to authenticated;
revoke all on function kynex_private.identity(text,text,text),public.account_identity(text,text,text) from public,anon;
grant execute on function kynex_private.identity(text,text,text),public.account_identity(text,text,text) to authenticated;

-- Bind each request to auth.uid(). A one-call internal capability adapts the old RPC.
-- No bearer credential for a linked member leaves Postgres.
create function kynex_private.community(action text, peer uuid, value text, nonce uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard(case when action in ('search','request') then 'search' else 'social' end,
 case when action in ('search','request') then 25 else 120 end);
 m uuid; k text; r jsonb;
begin
 select id into m from kynex_private.members where account=u for update;
 if m is null then return null;end if;
 if action='search' then
   return jsonb_build_object('matches',coalesce((select jsonb_agg(jsonb_build_object('name',h.handle,'code',b.code))
   from kynex_private.handles h join kynex_private.members b on h.account=b.account
   where h.handle=lower(btrim(value)) and b.discoverable and b.id<>m and not exists
   (select from kynex_private.pairs p where m in(p.a,p.b) and b.id in(p.a,p.b))),'[]'));
 end if;
 if action is null or action not in ('state','request','accept','remove','report','block','send','photo','read_photo',
  'avatar','propose','agree','stop','streak','directory','post','unpost','like','comment','delete')
 then raise exception 'invalid_request';end if;
 k:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 update kynex_private.members set digest=sha256(convert_to(k,'UTF8')) where id=m;
 r:=public.kynex_social(k,action,peer,value,nonce);
 return r;
end $$;
create function public.account_social(action text,peer uuid default null,value text default '',nonce uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.community(action,peer,value,nonce)
$$;
revoke all on function kynex_private.community(text,uuid,text,uuid),public.account_social(text,uuid,text,uuid) from public,anon;
grant execute on function kynex_private.community(text,uuid,text,uuid),public.account_social(text,uuid,text,uuid) to authenticated;
create index invites_by_issuer on kynex_private.invites(issuer);
create index responses_by_pair on kynex_private.responses(pair);
create index responses_by_post on kynex_private.responses(post,created desc);
create index feed_recent on kynex_private.posts(created desc);
