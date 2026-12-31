begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000891','session-a@example.invalid',now()),
 ('00000000-0000-4000-8000-000000000892','session-b@example.invalid',now());
insert into auth.sessions(id,user_id,created_at) values
 ('00000000-0000-4000-8000-000000000893','00000000-0000-4000-8000-000000000891',now()),
 ('00000000-0000-4000-8000-000000000894','00000000-0000-4000-8000-000000000891',now()-interval '1 day'),
 ('00000000-0000-4000-8000-000000000895','00000000-0000-4000-8000-000000000892',now());
set local role authenticated;
do $$declare a uuid:='00000000-0000-4000-8000-000000000891'; b uuid:='00000000-0000-4000-8000-000000000892'; result jsonb;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims','{"session_id":"00000000-0000-4000-8000-000000000893"}',true);
 result:=public.session_summary(a);
 assert (result->>'total')::int=2;
 assert result->'sessions'->0->>'current'='true';
 assert result->'sessions'->1->>'current'='false';
 assert not (result->'sessions'->0 ? 'id');
 begin perform public.session_summary(b);assert false;exception when raise_exception then assert sqlerrm='invalid_session';end;
 perform set_config('request.jwt.claims','{"session_id":"00000000-0000-4000-8000-000000000895"}',true);
 begin perform public.session_summary(a);assert false;exception when raise_exception then assert sqlerrm='invalid_session';end;
end$$;
reset role;
rollback;
