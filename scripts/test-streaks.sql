-- Duas identidades fictícias e papéis de cliente, em banco descartável.
begin;
insert into auth.users(id,email_confirmed_at)
 select ('bfd01111-1842-4571-bbd2-00000000000'||n)::uuid,now() from generate_series(1,2) n;
set local role authenticated;
do $$
declare
 a uuid:='bfd01111-1842-4571-bbd2-000000000001';
 b uuid:='bfd01111-1842-4571-bbd2-000000000002';
 pid uuid;
 code uuid;
 t bigint:=floor(extract(epoch from now())*1000);
 item jsonb;
 r jsonb;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_identity('connect','qa_duo_057_a');
 perform public.account_social('directory',null,'yes');
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.account_identity('connect','qa_duo_057_b');
 code:=(public.account_social('search',null,'qa_duo_057_a')->'matches'->0->>'code')::uuid;
 pid:=(public.account_social('request',code)->'friends'->0->>'id')::uuid;
 assert pid is not null;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('accept',pid);
 perform public.account_social('propose',pid);
 perform set_config('request.jwt.claim.sub',b::text,true);
 r:=public.account_social('agree',pid)->'friends'->0;
 assert r->>'duo'='true' and r->>'days'='0';
 assert not coalesce((r->>'mine')::boolean,false) and not coalesce((r->>'theirs')::boolean,false);
 item:=jsonb_build_array(jsonb_build_object('kind','tracks','key','["run"]','base',0,
   'body',jsonb_build_object('id','run','summary',jsonb_build_object(
     'id','run','started',t-61000,'ended',t,'sport','Caminhada','status','review',
     'elapsed',61000,'pointCount',5,'meters',65)::text)));
 perform public.cloud_exchange(b,0,item);
 r:=public.account_social('state')->'friends'->0;
 assert r->>'mine'='true' and r->>'days'='0';
 perform set_config('request.jwt.claim.sub',a::text,true);
 r:=public.account_social('state')->'friends'->0;
 assert r->>'theirs'='true' and not coalesce((r->>'mine')::boolean,false) and r->>'days'='0';
 assert not (r ?| array['route','summary','sport','meters','state']);
 item:=jsonb_build_array(jsonb_build_object('kind','strength_records','key','["history","partial",1]','base',0,
   'body',jsonb_build_object('id','partial','kind','history','revision',1,'payload',jsonb_build_object(
      'id','partial','started',t-61000,'ended',t,'entries','[{"logs":[{"done":true}]},{"logs":[]}]'::jsonb)::text)));
 perform public.cloud_exchange(a,0,item);
 perform public.cloud_exchange(a,0,item);
 r:=public.account_social('state')->'friends'->0;
 assert r->>'mine'='true' and r->>'theirs'='true' and r->>'days'='1';
 begin
   perform kynex_private.refresh_duo(pid);
   raise exception 'função interna acessível';
 exception when insufficient_privilege then null;
 end;
end $$;
reset role;

-- Simula uma dupla já ativa. Os testes de data usam o dia civil de Brasília,
-- mesmo se o servidor de QA estiver em outro fuso.
do $$
declare
 a uuid:='bfd01111-1842-4571-bbd2-000000000001';
 b uuid:='bfd01111-1842-4571-bbd2-000000000002';
 today date:=(now() at time zone 'America/Sao_Paulo')::date;
 gap date;
 d date;
 pid uuid;
 n int;
 t bigint;
begin
 select p.id into strict pid from kynex_private.pairs p
 join kynex_private.members m on m.id=p.a where m.account='bfd01111-1842-4571-bbd2-000000000002'::uuid;
 -- Lacuna num dia útil, coberta apenas depois por uma proteção privada.
 gap:=today-1;
 while extract(isodow from gap)>5 loop gap:=gap-1; end loop;
 update kynex_private.pairs set automatic_from=gap-1,inherited_days=0 where id=pid;
 for d in select gap-1+i from generate_series(0,today-gap) i loop
   if d<>gap then insert into kynex_private.participation values(a,d); end if;
   insert into kynex_private.participation values(b,d);
 end loop;
 perform kynex_private.refresh_duo(pid);
 assert (select days=today-gap from kynex_private.pairs where id=pid);
 insert into kynex_private.records(owner,kind,key,body) values
   (a,'continuity_days',jsonb_build_array(gap)::text,jsonb_build_object('day',gap,'state','protected'));
 n:=today-gap+1;
 assert (select days=n from kynex_private.pairs where id=pid);
 assert not exists(select from kynex_private.participation where owner=a and day=gap);
 -- A atividade chega offline, um segundo antes da meia-noite. Um novo envio
 -- e uma segunda atividade no mesmo dia não podem gerar outro crédito.
 t:=extract(epoch from ((gap+1)::timestamp at time zone 'America/Sao_Paulo'))::bigint*1000-1000;
 insert into kynex_private.records(owner,kind,key,body)
 select a,'strength_records',id,jsonb_build_object('id',id,'kind','history',
   'payload',jsonb_build_object('id',id,'started',t-10000,'ended',t,
     'entries','[{"logs":[{"done":true}]}]'::jsonb)::text)
 from (values('late1'),('late2')) as activity(id);
 assert (select count(*)=1 from kynex_private.participation where owner=a and day=gap);
 assert (select days=n+1 from kynex_private.pairs where id=pid);
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('stop',pid);
 assert (select not duo and days=0 and automatic_from is null from kynex_private.pairs where id=pid);
 perform kynex_private.refresh_duo(pid);
 assert (select days=0 from kynex_private.pairs where id=pid);
 perform public.account_social('block',pid);
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert public.account_social('state')->'friends'='[]'::jsonb;
end $$;
rollback;
