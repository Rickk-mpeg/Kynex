-- Dados sintéticos apenas, banco descartável.
begin;
set local role anon;
do $$begin
 begin perform 1 from kynex_private.review_cases;assert false;exception when insufficient_privilege then null;end;
 begin perform kynex_private.review_case(gen_random_uuid(),0,'triage');assert false;exception when insufficient_privilege then null;end;
end$$;
set local role authenticated;
do $$begin
 perform set_config('request.jwt.claims','{"user_metadata":{"admin":true}}',true);
 begin perform 1 from kynex_private.review_cases;assert false;exception when insufficient_privilege then null;end;
 begin perform 1 from kynex_private.review_history;assert false;exception when insufficient_privilege then null;end;
 begin perform kynex_private.review_case(gen_random_uuid(),0,'triage');assert false;exception when insufficient_privilege then null;end;
 begin update kynex_private.review_cases set revision=100;assert false;exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$
declare x uuid; y uuid; t uuid:=gen_random_uuid(); ticket uuid; pair_id uuid; gid uuid:=gen_random_uuid();
begin
 insert into kynex_private.members(alias,digest) values('Teste A',sha256('A')) returning id into x;
 insert into kynex_private.members(alias,digest) values('Teste B',sha256('B')) returning id into y;
 insert into kynex_private.pairs(a,b) values(x,y) returning id into pair_id;
 insert into kynex_private.reports(pair,reporter) values(pair_id,x);
 insert into kynex_private.direct_reports(source_id,reporter,sender,reason,evidence) values(33,x,y,'privacy','texto privado');
 insert into kynex_private.group_reports(subject_group,reason,reporter) values(gid,'harassment',x);
 insert into kynex_private.group_content_reports(source_id,reporter,kind,reason,evidence)
  values(42,x,'comment','privacy','texto privado');
 insert into kynex_private.feed_reports(reporter,target,reason) values(x,t,'spam'),(y,t,'spam');
 begin
  insert into kynex_private.feed_reports(reporter,target,reason) values(x,t,'privacy');assert false;
 exception when unique_violation then null;end;
 assert (select count(*) from kynex_private.review_cases)=6;
 assert (select count(distinct source) from kynex_private.review_cases)=5;
 assert not exists(select from kynex_private.review_cases r where to_jsonb(r)::text like '%texto privado%' or to_jsonb(r)::text like '%'||x::text||'%');
 select id into strict ticket from kynex_private.review_cases where source='group_content_reports';
 begin perform kynex_private.review_case(ticket,0,'action_taken');assert false;
 exception when raise_exception then assert sqlerrm='invalid_review';end;
 assert kynex_private.review_case(ticket,0,'triage')=1;
 begin perform kynex_private.review_case(ticket,0,'escalated');assert false;
 exception when raise_exception then assert sqlerrm='review_conflict';end;
 assert kynex_private.review_case(ticket,1,'escalated')=2;
 assert (select stage='hold' and review_due is null from kynex_private.review_cases where id=ticket);
 assert kynex_private.review_case(ticket,2,'triage')=3;
 assert kynex_private.review_case(ticket,3,'action_taken')=4;
 assert (select stage='closed' and review_due>=now()+interval '90 days' from kynex_private.review_cases where id=ticket);
 begin perform kynex_private.review_case(ticket,4,'retain');assert false;
 exception when raise_exception then assert sqlerrm='invalid_review';end;
 update kynex_private.review_cases set review_due=now()-interval '1 day' where id=ticket;
 assert kynex_private.review_case(ticket,4,'retain')=5;
 assert (select count(*) from kynex_private.review_history where case_id=ticket and acting_role=current_user and login_role=session_user)=5;
 delete from kynex_private.members where id in(x,y);
 assert (select count(*) from kynex_private.feed_reports where target=t and reporter is null)=2;
 assert (select count(*) from kynex_private.review_cases)=6;
end$$;
rollback;
