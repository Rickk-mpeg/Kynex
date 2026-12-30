-- Synthetic baseline fixture. Only for the disposable test-db runner.
insert into auth.users(id,email,email_confirmed_at)
 select ('fa9d0000-0000-4000-8000-00000000000'||n)::uuid,
 'fixture'||n||'@example.invalid',now() from generate_series(1,3) n;
set role authenticated;
do $$
declare a uuid:='fa9d0000-0000-4000-8000-000000000001';
 b uuid:='fa9d0000-0000-4000-8000-000000000002';
 c uuid:='fa9d0000-0000-4000-8000-000000000003';
 code uuid; p uuid; blocked uuid; post_id uuid; msg bigint;
 t bigint:=floor(extract(epoch from now())*1000); changes jsonb;
begin
 perform set_config('request.jwt.claim.sub',a::text,false);
 perform public.finish_profile(a,'upgrade_a','Fixture A','UTC');
 perform public.account_identity('connect','upgrade_a');
 code:=(public.account_social('directory',null,'yes')->'me'->>'code')::uuid;
 perform set_config('request.jwt.claim.sub',b::text,false);
 perform public.finish_profile(b,'upgrade_b','Fixture B','UTC');
 perform public.account_identity('connect','upgrade_b');
 p:=(public.account_social('request',code)->'friends'->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',a::text,false);
 perform public.account_social('accept',p);
 perform public.account_social('propose',p);
 perform public.account_social('send',p,'Mensagem sintetica',gen_random_uuid());
 perform public.account_social('photo',p,repeat('A',230400),gen_random_uuid());
 perform public.account_social('post',null,'Pedal',gen_random_uuid());
 insert into public.activity_archive(id,payload)
 values('fa9d0000-0000-4000-8000-000000000010','{"id":"fa9d0000-0000-4000-8000-000000000010","day":"2026-12-01","type":"Pedal","started":1,"ended":10}');
 changes:=jsonb_build_array(jsonb_build_object('kind','strength_records','key','["history","fixture",1]','base',0,'body',
 jsonb_build_object('id','fixture','kind','history','payload',jsonb_build_object('id','fixture','ended',t,'started',t-90000,
 'entries','[{"logs":[{"done":true}]}]'::jsonb)::text)));
 perform public.cloud_exchange(a,0,changes);
 perform set_config('request.jwt.claim.sub',b::text,false);
 perform public.account_social('agree',p);
 perform public.cloud_exchange(b,0,changes);
 post_id:=(public.account_social('state')->'feed'->0->>'id')::uuid;
 perform public.account_social('comment',post_id,'Resposta sintetica',gen_random_uuid());
 msg:=(public.social_inbox(b,p,9223372036854775807)->'messages'->0->>'id')::bigint;
 perform public.social_inbox(b,p,null,msg);
 perform set_config('request.jwt.claim.sub',c::text,false);
 perform public.finish_profile(c,'upgrade_c','Fixture C','UTC');
 perform public.account_identity('connect','upgrade_c');
 blocked:=(public.account_social('request',code)->'friends'->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',a::text,false);
 perform public.account_social('accept',blocked);
 perform public.account_social('report',blocked);
end$$;
reset role;
reset request.jwt.claim.sub;

-- Snapshot exact old columns, with complete row multiplicity and stable ordering.
-- No real user data is ever read by this test.
create temp table upgrade_snapshot(relation text primary key, fields text not null, rows jsonb not null);
do $$
declare rel record; cols text; data jsonb;
begin
 for rel in select c.oid,format('%I.%I',n.nspname,c.relname) as name
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where c.relkind='r' and (n.nspname='kynex_private' or
 (n.nspname='public' and c.relname in ('profiles','activity_archive','social_signal')) or
 (n.nspname='auth' and c.relname='users'))
 loop
  select string_agg(quote_ident(attname),',' order by attnum) into cols
  from pg_attribute where attrelid=rel.oid and attnum>0 and not attisdropped;
  execute format('select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),''[]'') from (select %s from %s) r',cols,rel.name) into data;
  insert into upgrade_snapshot values(rel.name,cols,data);
 end loop;
 assert (select count(*) from kynex_private.records)=2;
 assert (select count(*) from kynex_private.messages)=2;
 assert (select count(*) from kynex_private.posts)=1;
 assert (select count(*) from kynex_private.reports)=1;
 assert (select count(*) from kynex_private.pairs where status='blocked')=1;
 assert (select count(*) from kynex_private.pairs where duo and status='accepted')=1;
end$$;
