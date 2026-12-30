-- No operator is provisioned by this migration.
create table kynex_private.support_operators (
 account uuid primary key references auth.users on delete cascade
);
create table kynex_private.support_flags (
 name text primary key check(name='support_form'), enabled boolean not null default false
);
insert into kynex_private.support_flags(name) values ('support_form');
create table kynex_private.support_audit (
 id bigint generated always as identity primary key,
 operator uuid references auth.users on delete set null,
 enabled boolean not null,
 at timestamptz not null default now()
);
alter table kynex_private.support_operators enable row level security;
alter table kynex_private.support_flags enable row level security;
alter table kynex_private.support_audit enable row level security;
revoke all on kynex_private.support_operators,kynex_private.support_flags,kynex_private.support_audit from public,anon,authenticated;
create table kynex_private.support_tickets (
 id uuid primary key,
 owner uuid not null references auth.users on delete cascade,
 kind text not null check(kind in ('feedback','bug')),
 body text not null check(length(body) between 1 and 1000),
 diagnostic text check(length(diagnostic)<=100),
 created timestamptz not null default now(),
 closed timestamptz,
 closed_by uuid references auth.users on delete set null
);
create index support_ticket_owner on kynex_private.support_tickets(owner,created);
create index support_ticket_open on kynex_private.support_tickets(created) where closed is null;
alter table kynex_private.support_tickets enable row level security;
revoke all on kynex_private.support_tickets from public,anon,authenticated;
create function kynex_private.support_api(expected uuid,op text,p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('support',20); admin boolean; active boolean;
begin
 if u is distinct from expected or jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>5200 then
  raise exception 'invalid_request';
 end if;
 select exists(select from kynex_private.support_operators where account=u) into admin;
 select f.enabled into active from kynex_private.support_flags f where name='support_form';
 if op='status' then return jsonb_build_object('enabled',active,'admin',admin);end if;
 if op='submit' then
  if not active then raise exception 'unavailable';end if;
  if coalesce(p->>'kind','') not in ('feedback','bug')
     or length(btrim(coalesce(p->>'body',''))) not between 1 and 1000
     or (p ? 'diagnostic' and coalesce(p->>'diagnostic','') !~ '^KYNEX [0-9]+[.][0-9]+[.][0-9]+[a-zA-Z0-9.-]* / (dev|[a-f0-9]{12}) / (web|ios|android)$')
  then raise exception 'invalid_request';end if;
  -- guard serializes mutations from this account for the duration of the transaction.
  if exists(select from kynex_private.support_tickets where id=(p->>'id')::uuid and owner=u) then return '{"ok":true}';end if;
  if (select count(*) from kynex_private.support_tickets where owner=u)>=50
     or (select count(*) from kynex_private.support_tickets where owner=u and created>now()-interval '1 day')>=5
  then raise exception 'rate_limit';end if;
  insert into kynex_private.support_tickets(id,owner,kind,body,diagnostic)
    values((p->>'id')::uuid,u,p->>'kind',btrim(p->>'body'),p->>'diagnostic');
  return '{"ok":true}';
 end if;
 if not admin then raise exception 'forbidden';end if;
 if op='queue' then
  return jsonb_build_object('enabled',active,
   'openTickets',(select count(*) from kynex_private.support_tickets where closed is null),
   'tickets',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,kind,body,diagnostic,created from kynex_private.support_tickets where closed is null order by created limit 25)t),'[]'),
   'openReports',(select count(*) from kynex_private.review_cases where stage<>'closed'),
   'reports',coalesce((select jsonb_agg(to_jsonb(t)) from
    (select id,source,reason,received,stage from kynex_private.review_cases where stage<>'closed' order by received limit 25)t),'[]'));
 elsif op='close' then
  update kynex_private.support_tickets set closed=now(),closed_by=u where id=(p->>'id')::uuid and closed is null;
  if not found then raise exception 'unavailable';end if;
 elsif op='flag' then
  if jsonb_typeof(p->'enabled') is distinct from 'boolean' then raise exception 'invalid_request';end if;
  update kynex_private.support_flags set enabled=(p->>'enabled')::boolean where name='support_form';
  insert into kynex_private.support_audit(operator,enabled) values(u,(p->>'enabled')::boolean);
 else raise exception 'invalid_request';end if;
 return '{"ok":true}';
end$$;
create function public.support_api(expected uuid,op text,p jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.support_api(expected,op,p)
$$;
revoke all on function public.support_api(uuid,text,jsonb),kynex_private.support_api(uuid,text,jsonb) from public,anon;
grant execute on function public.support_api(uuid,text,jsonb),kynex_private.support_api(uuid,text,jsonb) to authenticated;
