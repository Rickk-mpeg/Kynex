-- Local harness with two synthetic Supabase Auth users, in a disposable DB only.
begin;
insert into auth.users(id) values('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$
declare
 activity uuid:=gen_random_uuid();
 data jsonb:=jsonb_build_object('id',activity,'day','2026-12-01','type','Pedal','started',1,'ended',10);
begin
 insert into public.activity_archive(id,payload) values(activity,data);
 assert (select count(*) from public.activity_archive)=1;
 begin
 insert into public.activity_archive(id,payload) values(activity,data);assert false;
 exception when unique_violation then null;end;
 begin
 insert into public.activity_archive(owner,id,payload) values('10000000-0000-4000-8000-000000000002',activity,data);assert false;
 exception when insufficient_privilege then null;end;
 begin
 update public.activity_archive set payload=data;assert false;
 exception when insufficient_privilege then null;end;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
do $$begin
 assert (select count(*) from public.activity_archive)=0;
 delete from public.activity_archive;
 assert not found;
end $$;
rollback;
