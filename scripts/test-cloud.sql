begin;
insert into auth.users(id,email_confirmed_at)
 select ('a19a419e-182f-4584-bbd2-00000000000'||n)::uuid,now() from generate_series(1,3) n;
set local role anon;
do $$begin
 begin perform public.cloud_exchange(null,0); raise exception 'anon';exception when insufficient_privilege then null;end;
end$$;
set local role authenticated;
do $$
declare a uuid:='a19a419e-182f-4584-bbd2-000000000001';b uuid:='a19a419e-182f-4584-bbd2-000000000002';
 c uuid:='a19a419e-182f-4584-bbd2-000000000003';pair_id uuid; code uuid; r jsonb; mid text; rev bigint;
 t bigint:=floor(extract(epoch from now())*1000); changes jsonb;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert public.account_identity('claim','admin')->>'error'='invalid_handle';
 assert public.account_identity('connect','QA_f127_A')->>'handle'='qa_f127_a';
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert public.account_identity('claim','qa_f127_a')->>'error'='taken';
 perform public.account_identity('connect','qa_f127_b');
 assert public.account_social('search',null,'qa_f127_a')->'matches'='[]';
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('directory',null,'yes');
 perform set_config('request.jwt.claim.sub',b::text,true);
 code:=(public.account_social('search',null,'QA_f127_A')->'matches'->0->>'code')::uuid;
 assert code is not null;
 pair_id:=(public.account_social('request',code)->'friends'->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('accept',pair_id);
 perform public.account_social('propose',pair_id);
 perform public.account_social('avatar',null,repeat('A',9216));
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.account_social('agree',pair_id);
 assert (public.account_social('send',pair_id,'teste',gen_random_uuid())->'messages'->0->>'body')='teste';
 r:=public.account_social('photo',pair_id,repeat('A',230400),gen_random_uuid());
 mid:=r->'pictures'->>0;
 assert mid is not null and r->'portraits'->>pair_id::text is not null;
 changes:=jsonb_build_array(jsonb_build_object('kind','strength_records','key','["history","w",1]','base',0,'body',
 jsonb_build_object('id','w','kind','history','payload',jsonb_build_object('id','w','ended',t,'started',t-90000,
 'entries','[{"logs":[{"done":true}]}]'::jsonb)::text)));
 r:=public.cloud_exchange(b,0,changes);
 assert jsonb_array_length(r->'page')=1;
 rev:=(r->'accepted'->0->>'rev')::bigint;
 assert public.cloud_exchange(b,rev,changes)->'page'='[]';
 assert jsonb_array_length(public.cloud_exchange(b,rev,jsonb_set(changes,'{0,body,payload}','"changed"'))->'conflicts')=1;
 assert public.account_social('state')->'friends'->0->>'days'='0';
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert public.cloud_exchange(a,0)->'page'='[]';
 perform public.cloud_exchange(a,0,changes);
 assert public.account_social('state')->'friends'->0->>'days'='1';
 perform public.cloud_exchange(a,0,jsonb_set(changes,'{0,key}','"another"'));
 assert public.account_social('state')->'friends'->0->>'days'='1';
 assert length(public.account_social('read_photo',pair_id,mid)->>'rgb')>0;
 perform public.cloud_exchange(a,0,'[{"kind":"routes","key":"g","body":{"points":"[]"},"base":0},{"kind":"pictures","key":"p","body":{"jpeg":"test"},"base":0}]');
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.account_identity('connect','qa_f127_c');
 assert public.cloud_exchange(c,0)->'page'='[]';
 begin perform public.cloud_exchange(a,0); raise exception 'owner';exception when others then assert sqlerrm='invalid_request';end;
 begin perform public.account_social('read_photo',pair_id,mid);raise exception 'photo';exception when others then assert sqlerrm='unavailable';end;
 assert not exists(select from public.social_signal);
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_social('report',pair_id);
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert public.account_social('state')->'friends'='[]';
 begin perform public.account_social('send',pair_id,'x',gen_random_uuid());raise exception 'blocked';exception when others then assert sqlerrm='unavailable';end;
end$$;
rollback;
