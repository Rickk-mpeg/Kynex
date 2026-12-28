begin;
insert into auth.users(id,email_confirmed_at) values ('57000000-0000-4000-8000-000000000001',now());
set local role authenticated;
do $$
declare u uuid:='57000000-0000-4000-8000-000000000001'; r jsonb;
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform public.cloud_exchange(u,0,'[{"kind":"pictures","base":0,"key":"p","body":{"data":"teste"}},{"kind":"routes","base":0,"key":"r","body":{"points":"[]"}},{"kind":"device_preferences","base":0,"key":"t","body":{"theme":"dark"}}]',true,true);
 r:=public.cloud_exchange(u,0,'[]',false,false)->'page';
 assert jsonb_array_length(r)=1 and r->0->>'kind'='device_preferences';
 assert jsonb_array_length(public.cloud_exchange(u,0,'[]',true,false)->'page')=2;
 assert public.cloud_exchange(u,0,'[]',false,true)->'page'->0->>'kind'='routes';
 assert jsonb_array_length(public.cloud_exchange(u,0,'[]')->'page')=3;
 begin
   perform public.cloud_exchange(u,0,'[{"kind":"pictures","key":"x","body":{},"base":0}]',false,true);
   assert false;
 exception when raise_exception then assert sqlerrm='media_disabled';end;
end $$;
rollback;
