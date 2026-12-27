begin;
insert into auth.users(id,email_confirmed_at)
 select ('021cb1cf-d8d0-4f43-8bd7-9b2ce6f6058'||n)::uuid,now() from generate_series(1,3) n;
set local role anon;
do $$begin
 begin perform public.finish_profile(null,'nome','Nome','UTC');assert false;exception when insufficient_privilege then null;end;
 begin perform public.social_inbox(null);assert false;exception when insufficient_privilege then null;end;
end$$;
set local role authenticated;
do $$
declare a uuid:='021cb1cf-d8d0-4f43-8bd7-9b2ce6f60581'; b uuid:='021cb1cf-d8d0-4f43-8bd7-9b2ce6f60582';
 c uuid:='021cb1cf-d8d0-4f43-8bd7-9b2ce6f60583'; code uuid; p uuid; mid bigint; page jsonb;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform public.finish_profile(b,'teste_a','A','UTC');assert false;exception when raise_exception then assert sqlerrm='invalid_session';end;
 begin perform public.finish_profile(a,'teste_a','A','XX/Unknown');assert false;exception when raise_exception then assert sqlerrm='Fuso inválido';end;
 assert public.account_identity('available','teste_a')->>'available'='true';
 assert public.finish_profile(a,' TESTE_A ','A','America/Sao_Paulo')->>'id'=a::text;
 assert public.finish_profile(a,'teste_a','B','UTC')->>'display_name'='A';
 assert public.finish_profile(a,'teste_z','A','UTC')->>'error'='taken';
 perform public.account_identity('connect','teste_a');
 code:=(public.account_social('directory',null,'yes')->'me'->>'code')::uuid;
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert public.finish_profile(b,'Teste_A','B','UTC')->>'error'='taken';
 assert not exists(select from public.profiles);
 perform public.finish_profile(b,'teste_b','B','UTC');
 perform public.account_identity('connect','teste_b');
 p:=(public.account_social('request',code)->'friends'->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('accept',p);
 perform public.account_social('send',p,'A',gen_random_uuid());
 perform public.account_social('photo',p,repeat('A',230400),gen_random_uuid());
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert public.social_inbox(b)->'unread'->>p::text='2';
 page:=public.social_inbox(b,p,9223372036854775807)->'messages';
 assert page->0->>'photo'='true' and not (page->0 ? 'picture');
 mid:=(page->0->>'id')::bigint;
 assert jsonb_array_length(public.social_inbox(b,p,mid)->'messages')=1;
 assert public.social_inbox(b,p,null,mid)->'unread'='{}'::jsonb;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.account_identity('connect','teste_c');
 begin perform public.social_inbox(c,p,mid);assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('block',p);
 perform set_config('request.jwt.claim.sub',b::text,true);
 begin perform public.social_inbox(b,p,mid);assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
end$$;
rollback;
