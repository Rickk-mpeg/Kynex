begin;
insert into auth.users(id,email_confirmed_at) values('2a69919e-182f-4584-bbd2-000000000001',now());
set local role authenticated;
do $$
declare u uuid:='2a69919e-182f-4584-bbd2-000000000001'; r jsonb;
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims','{}',true);
 perform public.account_identity('connect','qa_8694_privacy');
 r:=public.account_data(u,'export');
 assert r->>'username'='qa_8694_privacy' and not r->'social'?'digest';
 begin perform public.account_data(u,'delete');raise exception 'unexpected';exception when others then assert sqlerrm='recent_login_required';end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',floor(extract(epoch from now())))))::text,true);
 assert public.account_data(u,'delete')->>'removed'='true';
 begin perform public.account_data(u,'export');raise exception 'unexpected';exception when others then assert sqlerrm='invalid_session';end;
end$$;
reset role;
do $$begin assert not exists(select 1 from auth.users where id='2a69919e-182f-4584-bbd2-000000000001');end$$;
rollback;
