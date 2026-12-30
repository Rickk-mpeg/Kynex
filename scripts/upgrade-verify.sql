-- Run immediately after the candidate migrations, before other fixtures.
do $$
declare item record; data jsonb;
begin
 for item in select * from upgrade_snapshot loop
  execute format('select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),''[]'') from (select %s from %s) r',item.fields,item.relation) into data;
  assert data=item.rows,'Upgrade changed preexisting data in '||item.relation;
 end loop;
 assert exists(select from kynex_private.review_cases q join kynex_private.reports r
  on q.source='reports' and q.source_key=r.pair::text);
 assert exists(select from kynex_private.contact_blocks where
 first_account='fa9d0000-0000-4000-8000-000000000001' and second_account='fa9d0000-0000-4000-8000-000000000003');
 assert (select used_bytes from kynex_private.community_media_budget where singleton)=0;
end$$;
set role authenticated;
do $$
declare a uuid:='fa9d0000-0000-4000-8000-000000000001';
 b uuid:='fa9d0000-0000-4000-8000-000000000002';
 c uuid:='fa9d0000-0000-4000-8000-000000000003';
 p uuid; page jsonb; msg bigint;
begin
 perform set_config('request.jwt.claim.sub',a::text,false);
 assert jsonb_array_length(public.cloud_exchange(a,0)->'page')=1;
 assert (select count(*) from public.activity_archive)=1;
 p:=(public.account_social('state')->'friends'->0->>'id')::uuid;
 assert p is not null;
 page:=public.social_inbox(a,p,9223372036854775807);
 assert jsonb_array_length(page->'messages')=2;
 assert page->'chat'->>'shareReads'='false';
 msg:=(page->'messages'->0->>'id')::bigint;
 perform set_config('request.jwt.claim.sub',b::text,false);
 assert jsonb_array_length(public.cloud_exchange(b,0)->'page')=1;
 assert (select count(*) from public.activity_archive)=0;
 assert jsonb_array_length(public.social_inbox(b,p,9223372036854775807)->'messages')=2;
 perform set_config('request.jwt.claim.sub',c::text,false);
 assert public.cloud_exchange(c,0)->'page'='[]';
 assert (select count(*) from public.activity_archive)=0;
 begin perform public.social_inbox(c,p,msg);assert false;exception when raise_exception then assert sqlerrm='unavailable';end;
 begin perform 1 from kynex_private.records;assert false;exception when insufficient_privilege then null;end;
end$$;
reset role;
reset request.jwt.claim.sub;
