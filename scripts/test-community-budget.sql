begin;
insert into auth.users(id,email_confirmed_at) values('5a000000-0000-4000-8000-000000000058',now());
update kynex_private.community_media_budget set ceiling_bytes=192000;
set local role authenticated;
do $$
declare gid uuid; opts jsonb; idempotent jsonb:=jsonb_build_object('nonce',gen_random_uuid(),'photo',repeat('A',230400));
begin
 perform set_config('request.jwt.claim.sub','5a000000-0000-4000-8000-000000000058',true);
 perform public.account_identity('connect','qa_budget');
 begin update kynex_private.community_media_budget set ceiling_bytes=9999999;
 assert false;exception when insufficient_privilege then null;end;
 begin perform public.friends_feed('publish',idempotent);
 assert false;exception when raise_exception then assert sqlerrm='community_media_limit';end;
 assert public.friends_feed('list')='[]';
 gid:=(public.group_api('group_create',jsonb_build_object('name','Grupo QA','nonce',gen_random_uuid(),'avatar',repeat('B',9216)))->>'id')::uuid;
 opts:=jsonb_build_object('group',gid);
 perform public.group_content('send',opts||jsonb_build_object('nonce',gen_random_uuid(),'body','Texto permitido'));
 begin perform public.group_content('send',opts||idempotent);
 assert false;exception when raise_exception then assert sqlerrm='community_media_limit';end;
 assert jsonb_array_length(public.group_content('chat',opts))=1;
 perform public.group_api('group_delete',opts);
end $$;
reset role;
do $$begin assert (select used_bytes=0 from kynex_private.community_media_budget);end$$;
update kynex_private.community_media_budget set ceiling_bytes=200000;
set local role authenticated;
do $$
declare payload jsonb:=jsonb_build_object('nonce',gen_random_uuid(),'photo',repeat('A',230400));
begin
 perform public.friends_feed('publish',payload);
 perform public.friends_feed('publish',payload);
 assert jsonb_array_length(public.friends_feed('list'))=1;
end$$;
reset role;
do $$begin assert (select used_bytes=172800 from kynex_private.community_media_budget);end$$;
set local role authenticated;
select public.friends_feed('remove',jsonb_build_object('post',public.friends_feed('list')->0->>'id'));
reset role;
do $$begin assert (select used_bytes=0 from kynex_private.community_media_budget);end$$;
rollback;
