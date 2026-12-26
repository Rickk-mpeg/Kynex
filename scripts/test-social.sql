begin;
set local role anon;
do $$
declare
 x text:=repeat('a',64); y text:=repeat('b',64); z text:=repeat('c',64);
 pr uuid; r jsonb; inv uuid; msg uuid:=gen_random_uuid();
begin
 perform public.kynex_social(x,'join',null,'Alpha');
 perform public.kynex_social(z,'join',null,'Gamma');
 inv:=(public.kynex_social(x)->'me'->>'code')::uuid;
 perform public.kynex_social(y,'join',null,'Beta');
 r:=public.kynex_social(y,'request',inv);
 pr:=(r->'friends'->0->>'id')::uuid;
 assert pr is not null;
 begin
   perform public.kynex_social(y,'request',inv);
   assert false;
 exception when raise_exception then assert sqlerrm='invalid_request'; end;
 begin
   perform public.kynex_social(y,'send',pr,'early',msg);
   assert false;
 exception when raise_exception then assert sqlerrm='unavailable'; end;
 perform public.kynex_social(x,'accept',pr);
 perform public.kynex_social(y,'send',pr,'hello',msg);
 perform public.kynex_social(y,'send',pr,'hello',msg);
 assert jsonb_array_length(public.kynex_social(x,'state',pr)->'messages')=1;
 assert jsonb_array_length(public.kynex_social(z,'state',pr)->'messages')=0;
 perform public.kynex_social(x,'propose',pr);
 perform public.kynex_social(y,'agree',pr);
 perform public.kynex_social(y,'check',pr);
 assert public.kynex_social(y,'check',pr)->'friends'->0->>'days'='0';
 perform public.kynex_social(x,'check',pr);
 assert public.kynex_social(x,'check',pr)->'friends'->0->>'days'='1';
 perform public.kynex_social(y,'report',pr);
 assert jsonb_array_length(public.kynex_social(x,'state',pr)->'messages')=0;
 begin
   perform public.kynex_social(x,'send',pr,'blocked',gen_random_uuid());
   assert false;
 exception when raise_exception then assert sqlerrm='unavailable'; end;
 perform public.kynex_social(x,'delete');
end $$;
select 'passed' as social_checks;
rollback;
