begin;
set local role anon;
do $$
declare
 x text:=repeat('a',64); y text:=repeat('b',64); z text:=repeat('c',64);
 pr uuid; r jsonb; inv uuid; msg uuid:=gen_random_uuid(); post uuid; img text;
begin
 perform public.kynex_social(x,'join',null,'Alpha');
 perform public.kynex_social(y,'join',null,'Beta');
 perform public.kynex_social(z,'join',null,'Gamma');
 assert public.kynex_social(y,'search',null,'Alpha')->'matches'='[]'::jsonb;
 perform public.kynex_social(x,'directory',null,'yes');
 inv:=(public.kynex_social(y,'search',null,'Alpha')->'matches'->0->>'code')::uuid;
 pr:=(public.kynex_social(y,'request',inv)->'friends'->0->>'id')::uuid;
 perform public.kynex_social(x,'avatar',null,repeat('A',9216));
 assert public.kynex_social(y)->'portraits'='{}'::jsonb;
 perform public.kynex_social(x,'post',null,'Pedal',msg);
 assert public.kynex_social(y)->'feed'='[]'::jsonb;
 perform public.kynex_social(x,'accept',pr);
 r:=public.kynex_social(y);
 assert r->'portraits'->>pr::text is not null;
 post:=(r->'feed'->0->>'id')::uuid;
 assert post is not null;
 perform public.kynex_social(y,'like',post,'',gen_random_uuid());
 perform public.kynex_social(y,'like',post,'',gen_random_uuid());
 perform public.kynex_social(y,'comment',post,'Legal',gen_random_uuid());
 r:=public.kynex_social(x,'post',null,'Pedal',msg);
 assert jsonb_array_length(r->'feed')=1;
 assert jsonb_array_length(r->'feed'->0->'responses')=2;
 assert public.kynex_social(z)->'feed'='[]'::jsonb;
 begin
 perform public.kynex_social(y,'photo',pr,'bad',msg);assert false;
 exception when raise_exception then assert sqlerrm='invalid_image';end;
 r:=public.kynex_social(y,'photo',pr,repeat('A',230400),msg);
 img:=r->'pictures'->>0;
 assert img is not null;
 assert length(public.kynex_social(x,'read_photo',pr,img)->>'rgb')>230000;
 begin
 perform public.kynex_social(z,'read_photo',pr,img);assert false;
 exception when raise_exception then assert sqlerrm='unavailable';end;
 perform public.kynex_social(y,'block',pr);
 assert public.kynex_social(y)->'feed'='[]'::jsonb;
 begin
 perform public.kynex_social(x,'read_photo',pr,img);assert false;
 exception when raise_exception then assert sqlerrm='unavailable';end;
end $$;
rollback;
