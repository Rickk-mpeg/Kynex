-- R15. Apenas no banco descartável. Auth e claims sintéticos, sem GoTrue.
begin;
set local role anon;
do $$begin
 begin perform public.account_data(null,'delete');assert false;
 exception when insufficient_privilege then null;end;
end$$;
reset role;

do $$
declare
 aa uuid:=gen_random_uuid(); bb uuid:=gen_random_uuid(); cc uuid:=gen_random_uuid(); dd uuid:=gen_random_uuid();
 ma uuid; mb uuid; mc uuid; md uuid; ab uuid:=gen_random_uuid(); bc uuid:=gen_random_uuid();
 shared_id uuid:=gen_random_uuid(); owned_id uuid:=gen_random_uuid(); solo_id uuid:=gen_random_uuid();
 event_ref uuid; activity_id uuid:=gen_random_uuid(); reply_id uuid:=gen_random_uuid();
 post_a bigint; post_b bigint; direct_id bigint;
 photo bytea:=decode(repeat('A',230400),'base64'); baseline bigint; stamp bigint:=floor(extract(epoch from now()));
 claims jsonb; result jsonb;
begin
 select used_bytes into strict baseline from kynex_private.community_media_budget;
 insert into auth.users(id,email,email_confirmed_at) values
   (aa,'a@example.invalid',now()),(bb,'b@example.invalid',now()),
   (cc,'c@example.invalid',now()),(dd,'d@example.invalid',now());
 perform set_config('request.jwt.claim.sub',aa::text,true);
 perform public.account_identity('connect','qa_removal_a');
 perform set_config('request.jwt.claim.sub',bb::text,true);
 perform public.account_identity('connect','qa_removal_b');
 perform set_config('request.jwt.claim.sub',cc::text,true);
 perform public.account_identity('connect','qa_removal_c');
 perform set_config('request.jwt.claim.sub',dd::text,true);
 perform public.account_identity('connect','qa_removal_d');
 select id into strict ma from kynex_private.members where account=aa;
 select id into strict mb from kynex_private.members where account=bb;
 select id into strict mc from kynex_private.members where account=cc;
 select id into strict md from kynex_private.members where account=dd;

 -- Mesmas chaves locais em contas diferentes.
 insert into public.profiles(id,display_name,timezone) values(aa,'Perfil A','UTC'),(bb,'Perfil B','UTC');
 insert into kynex_private.records(owner,kind,key,body)
 values(aa,'pictures','foto','{"test":"A"}'),(bb,'pictures','foto','{"test":"B"}');
 insert into public.activity_archive(owner,id,payload)
 select id,activity_id,jsonb_build_object('id',activity_id,'day','2026-12-01','type','Pedal','started',1,'ended',2)
 from auth.users where id in (aa,bb);
 insert into kynex_private.community_preferences values(aa,'{"time":"09:00"}'),(bb,'{"time":"12:00"}');

 -- A e B têm uma conversa. B e C mantêm outra, sem A. D bloqueou A e B.
 update kynex_private.members set discoverable=true where id in (mb,mc);
 insert into kynex_private.pairs(id,a,b,status) values(ab,ma,mb,'accepted'),(bc,mb,mc,'accepted');
 insert into kynex_private.pairs(a,b,status) values(md,ma,'blocked'),(md,mb,'blocked');
 assert exists(select from kynex_private.contact_blocks where aa in (first_account,second_account));
 insert into kynex_private.messages(pair,sender,body,picture,request_id)
 values(ab,ma,'A para B',photo,gen_random_uuid()) returning id into direct_id;
 insert into kynex_private.messages(pair,sender,body,picture,request_id)
 values(ab,mb,'resposta a A',null,gen_random_uuid()),(bc,mb,'B para C',photo,gen_random_uuid());
 insert into kynex_private.direct_reports(reporter,sender,source_id,reason,evidence,image_hash)
 values(mb,ma,direct_id,'privacy','A para B',sha256(photo));
 insert into kynex_private.posts(author,source,sport,picture)
 values(ma,gen_random_uuid(),'Texto',photo),(mb,gen_random_uuid(),'Texto',photo);
 insert into kynex_private.responses(post,pair,member,nonce,body)
 select id,ab,ma,reply_id,'comentário de A' from kynex_private.posts where author=mb;
 insert into kynex_private.feed_reports(reporter,target,comment_member,reason,evidence)
 values(mb,reply_id,ma,'privacy','comentário de A');

 -- Grupo de B, grupo de A com sucessão e grupo que ficará vazio.
 insert into kynex_private.community_groups(id,creator,name,avatar,request_id)
 values(shared_id,mb,'Grupo de B',repeat('B',9216),gen_random_uuid()),
       (owned_id,ma,'Com sucessão',null,gen_random_uuid()),(solo_id,ma,'Individual',repeat('A',9216),gen_random_uuid());
 insert into kynex_private.group_members(group_id,member_id,role,joined)
 values(shared_id,mb,'owner',now()),(shared_id,ma,'member',now()),
       (owned_id,ma,'owner',now()),(owned_id,mc,'member',now()),(owned_id,mb,'admin',now()+interval '1 second'),
       (solo_id,ma,'owner',now());
 insert into kynex_private.group_content(group_id,author,kind,request_id,body,picture)
 values(shared_id,ma,'post',gen_random_uuid(),'post A',photo) returning id into post_a;
 insert into kynex_private.group_content(group_id,author,kind,request_id,body,picture)
 values(shared_id,mb,'post',gen_random_uuid(),'post B',photo) returning id into post_b;
 insert into kynex_private.group_content(group_id,author,kind,request_id,body,parent_id)
 values(shared_id,mb,'comment',gen_random_uuid(),'resposta ao post A',post_a),
       (owned_id,mc,'message',gen_random_uuid(),'mensagem de C',null);
 insert into kynex_private.group_reactions values(shared_id,post_a,mb);
 insert into kynex_private.group_receipts values(shared_id,ma,post_b),(shared_id,mb,post_a);
 insert into kynex_private.group_content_reports(group_id,source_id,reporter,author,kind,reason,evidence)
 values(shared_id,post_a,mb,ma,'post','privacy','post A');
 insert into kynex_private.group_events(group_id,creator,title,starts_at,zone,request_id)
 values(owned_id,ma,'Evento coletivo',now(),'UTC',gen_random_uuid()) returning id into event_ref;
 insert into kynex_private.group_attendance values(event_ref,ma,'going'),(event_ref,mc,'maybe');

 perform set_config('request.jwt.claim.sub',aa::text,true);
 execute 'set local role authenticated';
 perform public.group_content('react',jsonb_build_object('group',shared_id,'id',post_b,'active',true));
 -- Ausência de senha, OAuth isolado, senha vencida e horário futuro fora da tolerância.
 for claims in select jsonb_build_object('sub',aa,'amr',amr) from (values
   ('[]'::jsonb),
   (jsonb_build_array(jsonb_build_object('method','oauth','timestamp',stamp))),
   (jsonb_build_array(jsonb_build_object('method','password','timestamp',stamp-301))),
   (jsonb_build_array(jsonb_build_object('method','password','timestamp',stamp+31)))
 ) as cases(amr) loop
   perform set_config('request.jwt.claims',claims::text,true);
   begin perform public.account_data(aa,'delete');assert false;
   exception when raise_exception then assert sqlerrm='recent_login_required';end;
 end loop;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',aa,'amr',
   jsonb_build_array(jsonb_build_object('method','password','timestamp',stamp)))::text,true);
 begin perform public.account_data(bb,'delete');assert false;
 exception when raise_exception then assert sqlerrm='invalid_session';end;
 begin perform public.account_data(null,'delete');assert false;
 exception when raise_exception then assert sqlerrm='invalid_session';end;
 assert public.account_data(aa,'export')->>'username'='qa_removal_a';
 result:=public.account_data(aa,'delete');
 assert result='{"removed":true}';
 begin perform public.account_data(aa,'delete');assert false;
 exception when raise_exception then assert sqlerrm='invalid_session';end;
 begin perform public.account_data(aa,'export');assert false;
 exception when raise_exception then assert sqlerrm='invalid_session';end;
 execute 'reset role';

 assert not exists(select from auth.users where id=aa);
 assert not exists(select from public.profiles where id=aa);
 assert not exists(select from kynex_private.handles where account=aa);
 assert not exists(select from kynex_private.members where id=ma);
 assert not exists(select from kynex_private.records where owner=aa);
 assert not exists(select from public.activity_archive where owner=aa);
 assert not exists(select from kynex_private.community_preferences where owner=aa);
 assert not exists(select from kynex_private.contact_blocks where aa in (first_account,second_account));
 assert not exists(select from kynex_private.posts where author=ma);
 assert not exists(select from kynex_private.responses where member=ma);
 assert not exists(select from kynex_private.community_notices where owner=aa or pair=ab);
 assert not exists(select from kynex_private.group_members where member_id=ma);
 assert not exists(select from kynex_private.group_receipts where member_id=ma);
 assert not exists(select from kynex_private.group_attendance where member_id=ma);
 assert not exists(select from kynex_private.community_groups where id=solo_id);

 -- A conversa A/B inteira e as respostas ao post excluído dependem do vínculo removido.
 assert not exists(select from kynex_private.pairs where id=ab);
 assert not exists(select from kynex_private.messages where pair=ab);
 assert not exists(select from kynex_private.group_content where author=ma or parent_id=post_a);
 assert not exists(select from kynex_private.group_reactions where post_id=post_a or member_id=ma);
 -- As evidências ficam para revisão. As FKs de autor/remetente passam a NULL.
 -- O campo comment_member e as chaves internas de aviso não são FKs.
 assert exists(select from kynex_private.direct_reports where source_id=direct_id and reporter=mb
   and sender is null and evidence='A para B' and image_hash=sha256(photo));
 assert exists(select from kynex_private.group_content_reports where source_id=post_a and reporter=mb
   and author is null and evidence='post A');
 assert exists(select from kynex_private.feed_reports where target=reply_id and reporter=mb and evidence='comentário de A');

 assert (select count(*) from auth.users where id in (bb,cc,dd))=3;
 assert exists(select from public.profiles where id=bb and display_name='Perfil B');
 assert exists(select from kynex_private.records where owner=bb and key='foto' and body='{"test":"B"}');
 assert exists(select from public.activity_archive where owner=bb and id=activity_id);
 assert exists(select from kynex_private.community_preferences where owner=bb and settings->>'time'='12:00');
 assert exists(select from kynex_private.contact_blocks where first_account=least(bb,dd) and second_account=greatest(bb,dd));
 assert exists(select from kynex_private.messages where pair=bc and body='B para C' and picture=photo);
 assert exists(select from kynex_private.posts where author=mb and picture=photo);
 assert exists(select from kynex_private.community_groups where id=shared_id and creator=mb and avatar=repeat('B',9216));
 assert exists(select from kynex_private.group_content where id=post_b and author=mb and body='post B' and picture=photo);
 assert exists(select from kynex_private.group_receipts where group_id=shared_id and member_id=mb and seen=post_a);
 assert exists(select from kynex_private.community_groups where id=owned_id and creator is null);
 assert (select count(*) from kynex_private.group_members where group_id in (owned_id,shared_id) and member_id=mb and role='owner')=2;
 assert exists(select from kynex_private.group_content where group_id=owned_id and author=mc and body='mensagem de C');
 assert exists(select from kynex_private.group_events where id=event_ref and creator is null and title='Evento coletivo');
 assert exists(select from kynex_private.group_attendance where event_id=event_ref and member_id=mc and response='maybe');
 -- Somente as duas fotos de B no feed/grupo e o avatar coletivo entram nesta reserva.
 assert (select used_bytes from kynex_private.community_media_budget)=baseline+2*octet_length(photo)+9216;

 perform set_config('request.jwt.claim.sub',bb::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',bb)::text,true);
 execute 'set local role authenticated';
 result:=public.account_data(bb,'export');
 assert result->>'username'='qa_removal_b' and result->'community'->'content'->0->>'text'='post B';
 assert result::text !~ 'post A|A para B|resposta a A|mensagem de C|comentário de A|group_react:';
 assert position(ma::text in result::text)=0 and position(aa::text in result::text)=0;
 execute 'reset role';
end$$;
rollback;
