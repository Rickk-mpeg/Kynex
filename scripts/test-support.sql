begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000881','support-a@example.invalid',now()),
 ('00000000-0000-4000-8000-000000000882','support-b@example.invalid',now());
insert into kynex_private.support_operators values ('00000000-0000-4000-8000-000000000882');
set local role anon;
do $$begin
 begin perform public.support_api(null,'status');assert false;exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role authenticated;
do $$declare a uuid:='00000000-0000-4000-8000-000000000881'; b uuid:='00000000-0000-4000-8000-000000000882';
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert public.support_api(a,'status')='{"enabled":false,"admin":false}'::jsonb;
 begin perform public.support_api(a,'queue');assert false;exception when raise_exception then assert sqlerrm='forbidden';end;
 begin perform public.support_api(b,'status');assert false;exception when raise_exception then assert sqlerrm='invalid_request';end;
 begin perform public.support_api(a,'flag','{"enabled":true}');assert false;exception when raise_exception then assert sqlerrm='forbidden';end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert (public.support_api(b,'queue')->>'openReports')::int=0;
 perform public.support_api(b,'flag','{"enabled":true}');
 begin perform public.support_api(b,'flag','{"enabled":"true"}');assert false;exception when raise_exception then assert sqlerrm='invalid_request';end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert public.support_api(a,'status')='{"enabled":true,"admin":false}'::jsonb;
end$$;
reset role;
do $$begin assert (select count(*) from kynex_private.support_audit)=1; end$$;
rollback;
