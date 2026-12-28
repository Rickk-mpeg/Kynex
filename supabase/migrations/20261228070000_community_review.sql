-- Reavaliação interna de denúncias. Sem RPC pública nem novos privilégios.
-- Dois denunciantes da mesma publicação podem excluir suas contas. O SET NULL
-- deve preservar ambas as evidências, sem perder a deduplicação das contas ativas.
create unique index feed_reports_active_once on kynex_private.feed_reports
 (reporter,target,comment_member) nulls not distinct where reporter is not null;
alter table kynex_private.feed_reports drop constraint feed_reports_reporter_target_comment_member_key;

-- Uma denúncia por mensagem recebida. Conservar apenas a evidência selecionada.
create table kynex_private.direct_reports (
 id uuid primary key default gen_random_uuid(),
 reporter uuid references kynex_private.members on delete set null,
 sender uuid references kynex_private.members on delete set null,
 source_id bigint not null,
 reason text not null check(reason in ('harassment','inappropriate','spam','privacy','other')),
 evidence text not null,
 image_hash bytea,
 created timestamptz not null default clock_timestamp(),
 unique(reporter,source_id)
);
create index direct_reports_sender on kynex_private.direct_reports(sender);
alter table kynex_private.direct_reports enable row level security;
revoke all on kynex_private.direct_reports from public,anon,authenticated;
create function kynex_private.message_report(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('message_report',15); me uuid; msg kynex_private.messages;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>512 or
    coalesce(payload->>'reason','') not in ('harassment','inappropriate','spam','privacy','other')
 then raise exception 'invalid_request';end if;
 select id into me from kynex_private.members where account=u;
 select m.* into msg from kynex_private.messages m join kynex_private.pairs p on m.pair=p.id
 where m.id=(payload->>'id')::bigint and p.id=(payload->>'pair')::uuid and p.status='accepted'
   and me in (p.a,p.b) and m.sender<>me for share of p,m;
 if not found then raise exception 'unavailable';end if;
 insert into kynex_private.direct_reports(reporter,sender,source_id,reason,evidence,image_hash)
 values(me,msg.sender,msg.id,payload->>'reason',msg.body,sha256(msg.picture)) on conflict do nothing;
 return '{"ok":true}';
end $$;
revoke all on function kynex_private.message_report(jsonb) from public,anon,authenticated;
grant execute on function kynex_private.message_report(jsonb) to authenticated;

create table kynex_private.review_cases (
 id uuid primary key default gen_random_uuid(),
 source text not null check(source in ('reports','group_reports','group_content_reports','feed_reports','direct_reports')),
 source_key text not null,
 reason text not null,
 received timestamptz not null,
 stage text not null default 'open' check(stage in ('open','review','hold','closed')),
 revision int not null default 0,
 review_due timestamptz,
 unique(source,source_key),
 check ((stage='closed')=(review_due is not null))
);
create index review_waiting on kynex_private.review_cases(received,id) where stage<>'closed';
create index review_retention on kynex_private.review_cases(review_due,id) where stage='closed';

create table kynex_private.review_history (
 case_id uuid references kynex_private.review_cases not null,
 revision int not null,
 previous_stage text not null,
 stage text not null,
 outcome text not null check(outcome in
  ('triage','escalated','insufficient','no_violation','action_taken','retain')),
 login_role name not null default session_user,
 acting_role name not null default current_user,
 decided_at timestamptz not null default clock_timestamp(),
 primary key(case_id,revision)
);
alter table kynex_private.review_cases enable row level security;
alter table kynex_private.review_history enable row level security;
revoke all on kynex_private.review_cases,kynex_private.review_history from public,anon,authenticated;

-- Preservar apenas referências e classificação na fila. A evidência original
-- continua restrita à origem, sem replicar imagens, texto ou denunciante.
create function kynex_private.queue_review() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_table_name='reports' then
  insert into kynex_private.review_cases(source,source_key,reason,received)
   values(tg_table_name,new.pair::text,'conversation',new.reported_at);
 else
  insert into kynex_private.review_cases(source,source_key,reason,received)
   values(tg_table_name,new.id::text,new.reason,new.created);
 end if;
 return null;
end $$;
revoke all on function kynex_private.queue_review() from public,anon,authenticated;
create trigger queue_conversation after insert on kynex_private.reports
 for each row execute function kynex_private.queue_review();
create trigger queue_group after insert on kynex_private.group_reports
 for each row execute function kynex_private.queue_review();
create trigger queue_content after insert on kynex_private.group_content_reports
 for each row execute function kynex_private.queue_review();
create trigger queue_direct after insert on kynex_private.direct_reports
 for each row execute function kynex_private.queue_review();
create trigger queue_feed after insert on kynex_private.feed_reports
 for each row execute function kynex_private.queue_review();

insert into kynex_private.review_cases(source,source_key,reason,received)
 select 'reports',pair::text,'conversation',reported_at from kynex_private.reports
 union all select 'group_reports',id::text,reason,created from kynex_private.group_reports
 union all select 'group_content_reports',id::text,reason,created from kynex_private.group_content_reports
 union all select 'feed_reports',id::text,reason,created from kynex_private.feed_reports
 on conflict(source,source_key) do nothing;

-- Somente o operador já autorizado no banco. A sessão do usuário do app
-- não elege moderadores via JWT, metadados, nome, amizade ou papel no grupo.
create function kynex_private.review_case(ticket uuid, expected_revision int, decision text)
returns int language plpgsql security invoker set search_path='' as $$
declare
 item kynex_private.review_cases;
 destination text;
begin
 select * into item from kynex_private.review_cases where id=ticket for update;
 if not found or item.revision is distinct from expected_revision then raise exception 'review_conflict';end if;
 destination:=case
  when decision='triage' and item.stage<>'review' then 'review'
  when decision='escalated' and item.stage<>'hold' then 'hold'
  when decision in ('insufficient','no_violation','action_taken') and item.stage='review' then 'closed'
  when decision='retain' and item.stage='closed' and item.review_due<=clock_timestamp() then 'closed'
 end;
 if destination is null then raise exception 'invalid_review'; end if;
 insert into kynex_private.review_history(case_id,revision,previous_stage,stage,outcome)
  values(ticket,item.revision+1,item.stage,destination,decision);
 update kynex_private.review_cases set stage=destination,revision=item.revision+1,
  review_due=case when destination='closed' then clock_timestamp()+interval '90 days' end
  where id=ticket;
 return item.revision+1;
end $$;
revoke all on function kynex_private.review_case(uuid,int,text) from public,anon,authenticated;
