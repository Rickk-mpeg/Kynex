begin;
insert into auth.users(id,email_confirmed_at)
 select ('f21cb1cf-d8d0-4f43-8bd7-9b2ce6f6059'||n)::uuid,now() from generate_series(1,3) n;
set local role anon;
do $$begin
 begin perform public.shared_ficha('read','{}');assert false;exception when insufficient_privilege then null;end;
end$$;
set local role authenticated;
do $$
declare a uuid:='f21cb1cf-d8d0-4f43-8bd7-9b2ce6f60591'; b uuid:='f21cb1cf-d8d0-4f43-8bd7-9b2ce6f60592';
 c uuid:='f21cb1cf-d8d0-4f43-8bd7-9b2ce6f60593'; code uuid; p uuid; mid bigint;
 n uuid:=gen_random_uuid(); doc jsonb; packet jsonb; page jsonb;
begin
 doc:='{"format":"kynex-ficha","version":1,"name":"Ficha QA","entries":[{"exerciseId":"73","method":"Tradicional","sets":"","minimum":"","plannedReps":"","plannedSeconds":"","rest":""}]}';
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_identity('connect','ficha_a');
 code:=(public.account_social('directory',null,'yes')->'me'->>'code')::uuid;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.account_identity('connect','ficha_b');
 p:=(public.account_social('request',code)->'friends'->0->>'id')::uuid;
 packet:=jsonb_build_object('pair',p,'nonce',n,'ficha',doc);
 begin perform public.shared_ficha('send',packet);assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('accept',p);
 begin perform public.shared_ficha('send',packet||jsonb_build_object('ficha',doc||'{"notes":"privado"}'));assert false;exception when raise_exception then assert sqlerrm='invalid_request';end;
 begin perform public.shared_ficha('send',packet||jsonb_build_object('ficha',jsonb_set(doc,'{entries,0,exerciseId}','"custom:privado"')));assert false;exception when raise_exception then assert sqlerrm='invalid_request';end;
 begin perform public.shared_ficha('send',packet||jsonb_build_object('ficha',jsonb_set(doc,'{entries,0,sets}','"privado"')));assert false;exception when raise_exception then assert sqlerrm='invalid_request';end;
 mid:=(public.shared_ficha('send',packet)->>'id')::bigint;
 assert (public.shared_ficha('send',packet)->>'id')::bigint=mid;
 perform public.direct_chat('mute',jsonb_build_object('pair',p,'enabled',true));
 page:=public.account_data(a,'export');
 assert page->'messages'->0->'sharedFicha'=doc;
 assert page->'community'->'chatPreferences'->0->>'muted'='true';
 perform set_config('request.jwt.claim.sub',b::text,true);
 page:=public.social_inbox(b,p,9223372036854775807);
 assert page->'fichas' = jsonb_build_array(mid) and jsonb_array_length(page->'messages')=1;
 assert public.shared_ficha('read',jsonb_build_object('pair',p,'id',mid))=doc;
 page:=public.account_data(b,'export');
 assert page->>'messages' is null and page->'community'->'chatPreferences'='[]';
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.account_identity('connect','ficha_c');
 begin perform public.shared_ficha('read',jsonb_build_object('pair',p,'id',mid));assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('block',p);
 perform set_config('request.jwt.claim.sub',b::text,true);
 begin perform public.shared_ficha('read',jsonb_build_object('pair',p,'id',mid));assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
end$$;
rollback;
