-- Executar antes de admitir fixtures no banco descartável.
begin;
do $$begin
 assert public.homologation_status()='{"enabled":true,"admitted":0}'::jsonb;
 assert not has_table_privilege('authenticated','kynex_private.homologation_accounts','select,insert,update,delete');
 assert not has_table_privilege('anon','kynex_private.homologation_accounts','select,insert,update,delete');
end$$;
insert into auth.users(id,email,email_confirmed_at) values
 ('a9000000-0000-4000-8000-000000000001','approved@example.invalid',now()),
 ('a9000000-0000-4000-8000-000000000002','unapproved@example.invalid',now());
insert into public.profiles(id,display_name,timezone) values
 ('a9000000-0000-4000-8000-000000000001','Aprovado','UTC'),
 ('a9000000-0000-4000-8000-000000000002','Não aprovado','UTC');
insert into public.activity_archive(owner,id,payload) values
 ('a9000000-0000-4000-8000-000000000002','a9000000-0000-4000-8000-000000000003',
  '{"id":"a9000000-0000-4000-8000-000000000003","day":"2026-12-30","type":"Pedal","started":1,"ended":2}');
insert into public.social_signal(owner) values ('a9000000-0000-4000-8000-000000000002');
insert into kynex_private.homologation_accounts values ('a9000000-0000-4000-8000-000000000001');

set local role anon;
do $$begin
 assert public.homologation_status()='{"enabled":true,"admitted":1}'::jsonb;
 begin perform public.kynex_social(repeat('a',64),'join',null,'Negado');assert false;
 exception when insufficient_privilege then null;end;
 begin perform public.account_identity('get');assert false;
 exception when insufficient_privilege then null;end;
 begin perform 1 from kynex_private.homologation_accounts;assert false;
 exception when insufficient_privilege then null;end;
end$$;

set local role authenticated;
do $$
declare a uuid:='a9000000-0000-4000-8000-000000000001';
 b uuid:='a9000000-0000-4000-8000-000000000002'; statement text;
begin
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert not kynex_private.homologation_admitted();
 assert (select count(*) from public.profiles)=0;
 assert (select count(*) from public.activity_archive)=0;
 assert (select count(*) from public.social_signal)=0;
 update public.profiles set display_name='Negado' where id=b; assert not found;
 delete from public.activity_archive where owner=b; assert not found;
 begin insert into public.activity_archive(owner,id,payload)
  values(b,'a9000000-0000-4000-8000-000000000004',
    '{"id":"a9000000-0000-4000-8000-000000000004","day":"2026-12-30","type":"Pedal","started":1,"ended":2}');
  assert false; exception when insufficient_privilege then null;end;
 begin insert into kynex_private.homologation_accounts values(b);assert false;
 exception when insufficient_privilege then null;end;
 begin perform public.kynex_social(repeat('b',64),'join',null,'Negado');assert false;
 exception when insufficient_privilege then null;end;
 -- Todos os contratos autenticados expostos devem passar pelo guard.
 foreach statement in array array[
  'select public.account_identity(''get'')',
  'select public.account_social(''state'')',
  'select public.cloud_exchange(auth.uid(),0)',
  'select public.cloud_exchange(auth.uid(),0,''[]'',false,false)',
  'select public.finish_profile(auth.uid(),''homologation_b'',''B'',''UTC'')',
  'select public.social_inbox(auth.uid())',
  'select public.community_api(''preferences'')',
  'select public.group_api(''list'')',
  'select public.group_content(''list'')',
  'select public.group_events(''list'')',
  'select public.friends_feed(''list'')',
  'select public.direct_chat(''status'',''{}'')',
  'select public.shared_ficha(''status'',''{}'')',
  'select public.support_api(auth.uid(),''status'')',
  'select public.session_summary(auth.uid())',
  'select kynex_private.direct_chat(''status'',''{}'')'
 ] loop
  begin execute statement;assert false,statement;
  exception when raise_exception then assert sqlerrm='homologation_required',statement;end;
 end loop;
 -- Direitos do titular disponíveis mesmo após a perda da admissão.
 assert public.account_data(b,'export')->'profile'->>'id'=b::text;
 assert jsonb_array_length(public.account_data(b,'export')->'archive')=1;
 begin perform public.account_data(a,'export');assert false;
 exception when raise_exception then assert sqlerrm='invalid_session';end;
 begin perform public.account_data(b,'delete');assert false;
 exception when raise_exception then assert sqlerrm='recent_login_required';end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert kynex_private.homologation_admitted();
 assert (select count(*) from public.profiles)=1;
 assert (select count(*) from public.profiles where id=b)=0;
 assert (select count(*) from public.activity_archive)=0;
 perform public.account_identity('connect','homologation_a');
 assert public.account_social('state')->'me' is not null;
 assert public.cloud_exchange(a,0)->'page'='[]'::jsonb;
 assert public.community_api('preferences') is not null;
end$$;

reset role;
delete from kynex_private.homologation_accounts where account='a9000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$begin
 perform set_config('request.jwt.claim.sub','a9000000-0000-4000-8000-000000000001',true);
 assert (select count(*) from public.profiles)=0;
 begin perform public.account_identity('get');assert false;
 exception when raise_exception then assert sqlerrm='homologation_required';end;
 assert public.homologation_status()='{"enabled":true,"admitted":0}'::jsonb;
end$$;
rollback;
