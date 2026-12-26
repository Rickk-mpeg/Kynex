-- Invitation-only web pilot. No joins or foreign keys to training or health data.
create schema kynex_private;
revoke all on schema kynex_private from public, anon, authenticated;
create table kynex_private.members (
 id uuid primary key default gen_random_uuid(),
 digest bytea unique not null,
 alias text not null check (length(alias) between 2 and 24 and alias !~ '[[:cntrl:]]'),
 code uuid unique not null default gen_random_uuid()
);
create table kynex_private.invites (
 code uuid primary key default gen_random_uuid(),
 issuer uuid references kynex_private.members on delete cascade,
 expires timestamptz not null default now()+interval '48 hours'
);
create table kynex_private.pairs (
 id uuid primary key default gen_random_uuid(),
 a uuid not null references kynex_private.members on delete cascade,
 b uuid not null references kynex_private.members on delete cascade check(a<>b),
 status text not null default 'pending' check(status in ('pending','accepted','blocked')),
 proposal uuid, duo boolean not null default false,
 day_a date, day_b date, last_day date, days int not null default 0
);
create unique index pair_once on kynex_private.pairs(least(a,b),greatest(a,b));
create table kynex_private.messages (
 id bigint generated always as identity primary key,
 pair uuid not null references kynex_private.pairs on delete cascade,
 sender uuid not null references kynex_private.members on delete cascade,
 body text not null check(length(body) between 1 and 500),
 sent timestamptz not null default clock_timestamp(),
 request_id uuid not null, unique(sender,request_id)
);
create index thread_tail on kynex_private.messages(pair,id desc);
create index recent_sender on kynex_private.messages(sender,sent);
create table kynex_private.reports (
 pair uuid primary key references kynex_private.pairs on delete cascade,
 reporter uuid not null, reported_at timestamptz not null default now()
);
alter table kynex_private.members enable row level security;
alter table kynex_private.invites enable row level security;
alter table kynex_private.pairs enable row level security;
alter table kynex_private.messages enable row level security;
alter table kynex_private.reports enable row level security;
revoke all on all tables in schema kynex_private from public, anon, authenticated;

create function public.kynex_social(token text, action text default 'state', peer uuid default null,
 value text default '', nonce uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid;
 issuer_id uuid;
 target uuid;
 secret_hash bytea;
 today date := (now() at time zone 'America/Sao_Paulo')::date;
 p kynex_private.pairs%rowtype;
begin
 if token is null or token !~ '^[a-f0-9]{64}$' then raise exception 'invalid_session'; end if;
 secret_hash := sha256(convert_to(token,'UTF8'));
 if action='join' then
   lock table kynex_private.members in share row exclusive mode;
 end if;
 select id into me from kynex_private.members where digest=secret_hash for update;
 if me is null and action='join' then
   if (select count(*) from kynex_private.members)>=50 then raise exception 'full'; end if;
   delete from kynex_private.invites where code=peer and expires>now() returning issuer into issuer_id;
   if not found then raise exception 'invalid_invite'; end if;
   insert into kynex_private.members(digest,alias) values(secret_hash,btrim(value)) returning id into me;
   if issuer_id is not null then insert into kynex_private.pairs(a,b) values(me,issuer_id); end if;
 elsif me is null then raise exception 'invalid_session';
 elsif action='delete' then
   delete from kynex_private.members where id=me;
   return '{}'::jsonb;
 elsif action='invite' then
   delete from kynex_private.invites where expires<=now();
   if (select count(*) from kynex_private.invites where issuer=me)>=5 then raise exception 'invite_limit'; end if;
   insert into kynex_private.invites(issuer) values(me);
 elsif action='revoke' then
   delete from kynex_private.invites where issuer=me and code=peer;
 elsif action='request' then
   select id into target from kynex_private.members where code=peer and id<>me;
   if not found then raise exception 'invalid_request'; end if;
   insert into kynex_private.pairs(a,b) values(me,target) on conflict do nothing;
   if not found then raise exception 'invalid_request'; end if;
 elsif action not in ('state','join') then
   select * into p from kynex_private.pairs where id=peer and me in (a,b) and status<>'blocked' for update;
   if not found then raise exception 'unavailable'; end if;
   if action in ('block','report') then
     if action='report' then insert into kynex_private.reports(pair,reporter) values(peer,me); end if;
     update kynex_private.pairs set status='blocked' where id=peer;
   elsif action='remove' then
     delete from kynex_private.pairs where id=peer;
   elsif action='accept' and p.status='pending' and me=p.b then
     update kynex_private.pairs set status='accepted' where id=peer;
   elsif p.status<>'accepted' then raise exception 'unavailable';
   elsif action='send' and nonce is not null and length(btrim(value)) between 1 and 500 then
     if (select count(*) from kynex_private.messages where sender=me and sent>now()-interval '1 minute')>=20 then
       raise exception 'rate_limit';
     end if;
     insert into kynex_private.messages(pair,sender,body,request_id) values(peer,me,btrim(value),nonce)
       on conflict(sender,request_id) do nothing;
   elsif action='propose' and not p.duo and p.proposal is null then
     update kynex_private.pairs set proposal=me where id=peer;
   elsif action='agree' and p.proposal<>me then
     update kynex_private.pairs set duo=true,proposal=null where id=peer;
   elsif action='stop' then
     update kynex_private.pairs set duo=false,proposal=null,day_a=null,day_b=null,last_day=null,days=0 where id=peer;
   elsif action='check' and p.duo then
     if me=p.a then p.day_a:=today; else p.day_b:=today; end if;
     if p.day_a=today and p.day_b=today and p.last_day is distinct from today then
       p.days:=case when p.last_day=today-1 then p.days+1 else 1 end;
       p.last_day:=today;
     end if;
     update kynex_private.pairs set day_a=p.day_a,day_b=p.day_b,last_day=p.last_day,days=p.days where id=peer;
   else raise exception 'unavailable';
   end if;
 end if;
 return jsonb_build_object(
   'me',(select jsonb_build_object('name',alias,'code',code) from kynex_private.members where id=me),
   'invites',coalesce((select jsonb_agg(code order by expires desc) from kynex_private.invites where issuer=me and expires>now()),'[]'),
   'friends',coalesce((select jsonb_agg(jsonb_build_object(
     'id',f.id,'name',m.alias,'status',f.status,'incoming',me=f.b,'duo',f.duo,
     'asked',case when f.proposal=me then 'sent' when f.proposal is not null then 'received' end,
     'days',case when f.last_day>=today-1 then f.days else 0 end,
     'mine',case when f.a=me then f.day_a else f.day_b end=today,
     'theirs',case when f.b=me then f.day_a else f.day_b end=today
   ) order by m.alias,f.id)
   from kynex_private.pairs f join kynex_private.members m on m.id=case when f.a=me then f.b else f.a end
   where me in (f.a,f.b) and f.status<>'blocked'),'[]'),
   'messages',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'body',s.body,'at',s.sent,'mine',s.sender=me) order by s.id)
     from (select t.* from kynex_private.messages t join kynex_private.pairs f on f.id=t.pair
       where f.id=peer and me in (f.a,f.b) and f.status='accepted' order by t.id desc limit 50) s),'[]')
 );
end $$;
revoke all on function public.kynex_social(text,text,uuid,text,uuid) from public,authenticated,anon;
grant execute on function public.kynex_social(text,text,uuid,text,uuid) to anon;
