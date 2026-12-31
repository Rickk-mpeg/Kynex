-- R14. Dados inteiramente sintéticos, sem sessão ou provedor externo.
begin;
set local role anon;
do $$begin
 begin perform public.account_data(null,'export');assert false;exception when insufficient_privilege then null;end;
 begin perform kynex_private.community_export(null,null);assert false;exception when insufficient_privilege then null;end;
end$$;
reset role;

do $$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); newcomer uuid:=gen_random_uuid();
 ma uuid; mb uuid; gid uuid; link uuid; event_id uuid; post_id bigint;
 secret uuid:=gen_random_uuid(); data jsonb; c jsonb; saved jsonb; photo text:=repeat('A',230400);
begin
 insert into auth.users(id,email,email_confirmed_at) values
   (a,'a@example.invalid',now()),(b,'b@example.invalid',now()),(newcomer,'new@example.invalid',now());
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.account_identity('connect','qa_export_a');
 select id into ma from kynex_private.members where account=a;
 saved:=public.community_api('preferences')||'{"time":"09:15","configured":true}'::jsonb;
 perform public.community_api('save_preferences',saved);
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.account_identity('connect','qa_export_b');
 select id into mb from kynex_private.members where account=b;
 perform public.community_api('save_preferences',saved||'{"time":"01:23"}');
 update kynex_private.members set discoverable=true where id=mb;
 insert into kynex_private.pairs(a,b,status) values(ma,mb,'accepted') returning id into link;
 insert into kynex_private.pair_mutes values(a,link);
 insert into kynex_private.receipts values(ma,link,2),(mb,link,3);
 insert into kynex_private.messages(pair,sender,body,request_id) values
   (link,ma,'direta A',secret),(link,mb,'direta B',gen_random_uuid());
 insert into kynex_private.community_notices(owner,pair,kind,event_key,seen)
 values(a,link,'message',secret::text,true),(b,link,'nudge','externo',true);
 insert into kynex_private.community_groups(creator,name,request_id)
 values(mb,'Grupo compartilhado',secret) returning id into gid;
 insert into kynex_private.group_members(group_id,member_id,role,muted)
 values(gid,ma,'member',true),(gid,mb,'owner',false);
 insert into kynex_private.group_receipts values(gid,ma,11),(gid,mb,12);
 insert into kynex_private.group_content(group_id,author,kind,request_id,body,picture)
 values(gid,ma,'post',secret,'texto A',decode(photo,'base64')) returning id into post_id;
 insert into kynex_private.group_content(group_id,author,kind,request_id,body,removed)
 values(gid,mb,'message',gen_random_uuid(),'texto B',false),(gid,ma,'message',gen_random_uuid(),'removida',true);
 insert into kynex_private.group_reactions values(gid,post_id,mb);
 insert into kynex_private.group_content_reports(group_id,source_id,reporter,author,kind,reason,evidence)
 values(gid,post_id,mb,ma,'post','privacy','evidência privada');
 insert into kynex_private.group_events(group_id,creator,title,starts_at,zone,request_id)
 values(gid,ma,'Título editável',now(),'UTC',secret) returning id into event_id;
 insert into kynex_private.group_attendance values(event_id,ma,'going'),(event_id,mb,'maybe');

 execute 'set local role authenticated';
 begin perform kynex_private.community_export(a,ma);assert false;exception when insufficient_privilege then null;end;
 begin perform public.account_data(a,'export');assert false;exception when raise_exception then assert sqlerrm='invalid_session';end;
 begin perform public.account_data(null,'export');assert false;exception when raise_exception then assert sqlerrm='invalid_session';end;
 data:=public.account_data(b,'export');
 c:=data->'community';
 assert c->'preferences'->>'time'='01:23' and c->'mutedPairs'='[]';
 assert c->'content'->0->>'text'='texto B' and jsonb_array_length(c->'content')=1;
 assert c->'reactions'=jsonb_build_array(jsonb_build_object('group',gid,'post',post_id));
 assert c->'events'->0->>'answer'='maybe' and c->'events'->0->>'createdByMe'='false';
 assert data::text !~ 'texto A|direta A|a@example|evidência privada|Título editável|removida';

 perform set_config('request.jwt.claim.sub',a::text,true);
 data:=public.account_data(a,'export');
 c:=data->'community';
 assert data->>'username'='qa_export_a' and data->>'email'='a@example.invalid';
 assert data->'messages'->0->>'text'='direta A' and jsonb_array_length(data->'messages')=1;
 assert data::text !~ 'texto B|direta B|b@example|evidência privada|Título editável|removida|event_key|digest|request_id|reporter';
 assert position(secret::text in data::text)=0 and position(mb::text in data::text)=0 and position(b::text in data::text)=0;
 assert c->>'version'='1' and c->'preferences'=saved;
 assert c->'mutedPairs'=jsonb_build_array(link) and c->'receipts'=jsonb_build_array(jsonb_build_object('seen',2,'pair',link));
 assert c->'notices' @> '[{"kind":"message","read":true}]' and not c->'notices' @> '[{"kind":"nudge"}]';
 assert c->'memberships' @> '[{"role":"member","muted":true,"seen":11}]' and jsonb_array_length(c->'memberships')=1;
 assert c->'content'->0->>'text'='texto A' and c->'content'->0->>'rgb'=photo and jsonb_array_length(c->'content')=1;
 assert c->'events'->0->>'answer'='going' and c->'events'->0->>'createdByMe'='true' and c->'reactions'='[]';

 perform public.account_social('block',link);
 c:=public.account_data(a,'export')->'community';
 assert c->'memberships'='[]' and c->'content'='[]' and c->'events'='[]';
 assert c->'mutedPairs'='[]' and c->'receipts'='[]' and c->'notices'='[]';
 perform public.group_api('group_leave',jsonb_build_object('group',gid));
 c:=public.account_data(a,'export')->'community';
 assert c->'memberships'='[]' and c->'content'='[]' and c->'events'='[]';
 perform set_config('request.jwt.claim.sub',newcomer::text,true);
 data:=public.account_data(newcomer,'export');
 assert data->'social'='null' and data->'community'->'preferences'='null' and data->'community'->'content'='[]';
 execute 'reset role';
 assert exists(select from kynex_private.group_content where id=post_id and body='texto A');
end$$;
rollback;
