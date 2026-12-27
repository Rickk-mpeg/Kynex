-- Preserve 0.4 clients. Only the new wrapper is executable over PostgREST.
alter function public.kynex_social(text,text,uuid,text,uuid) set schema kynex_private;
revoke all on function kynex_private.kynex_social(text,text,uuid,text,uuid) from public,anon,authenticated;
alter table kynex_private.members add column discoverable boolean not null default false,
 add column portrait bytea check(octet_length(portrait)=6912);
alter table kynex_private.members add column streak_count integer check(streak_count between 0 and 100000), add column streak_on date;
alter table kynex_private.messages add column picture bytea check(octet_length(picture)=172800);
create table kynex_private.posts (
 id uuid primary key default gen_random_uuid(), author uuid not null references kynex_private.members on delete cascade,
 source uuid not null, sport text not null check(sport in ('Musculação','Corrida','Caminhada','Pedal')),
 created timestamptz not null default now(), unique(author,source)
);
create table kynex_private.responses (
 post uuid not null references kynex_private.posts on delete cascade,
 pair uuid not null references kynex_private.pairs on delete cascade,
 member uuid not null references kynex_private.members on delete cascade,
 nonce uuid not null, body text check(length(btrim(body)) between 1 and 200),
 created timestamptz default now(), primary key(member,nonce)
);
create unique index single_reaction on kynex_private.responses(post,member) where body is null;
alter table kynex_private.posts enable row level security;
alter table kynex_private.responses enable row level security;
revoke all on kynex_private.posts,kynex_private.responses from public, anon, authenticated;

create function public.kynex_social(token text, action text default 'state', peer uuid default null,
 value text default '', nonce uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid;
 result jsonb;
 today date := (now() at time zone 'America/Sao_Paulo')::date;
 link uuid;
 picture_data bytea;
 target uuid;
begin
 if token is null or token !~ '^[a-f0-9]{64}$' then raise exception 'invalid_session'; end if;
 if action in ('streak','directory','search','avatar','photo','read_photo','post','unpost','like','comment') then
   select id into me from kynex_private.members where digest=sha256(convert_to(token,'UTF8')) for update;
   if me is null then raise exception 'invalid_session'; end if;
   if action='streak' then
     update kynex_private.members set streak_count=nullif(value,'')::integer,streak_on=today where id=me;
   elsif action='directory' then
     update kynex_private.members set discoverable=(value='yes') where id=me;
   elsif action='search' and length(btrim(value)) between 3 and 24 then
     return jsonb_build_object('matches',coalesce((select jsonb_agg(jsonb_build_object('code',m.code,'name',m.alias))
      from (select code,alias from kynex_private.members m where m.discoverable and lower(m.alias)=lower(btrim(value)) and m.id<>me
       and not exists(select 1 from kynex_private.pairs p where me in(p.a,p.b) and m.id in(p.a,p.b))
       order by m.code limit 10) m),'[]'));
   elsif action='avatar' then
     if value<>'' and (length(value)<>9216 or value !~ '^[A-Za-z0-9+/]+$') then raise exception 'invalid_image';end if;
     update kynex_private.members set portrait=decode(nullif(value,''),'base64') where id=me;
   elsif action in ('photo','read_photo') then
     perform 1 from kynex_private.pairs where id=peer and status='accepted' and me in (a,b) for update;
     if not found then raise exception 'unavailable';end if;
     if action='read_photo' then
       select picture into picture_data from kynex_private.messages where pair=peer and id=value::bigint;
       if picture_data is null then raise exception 'unavailable';end if;
       return jsonb_build_object('rgb',encode(picture_data,'base64'));
     end if;
     if length(value)<>230400 or value is null or nonce is null or value !~ '^[A-Za-z0-9+/]+$' then raise exception 'invalid_image';end if;
     if (select count(*) from kynex_private.messages where sender=me and picture is not null and sent>now()-interval '1 day')>=10 then raise exception 'rate_limit';end if;
     insert into kynex_private.messages(pair,sender,body,request_id,picture) values(peer,me,'Foto',nonce,decode(value,'base64')) on conflict do nothing;
   elsif action='post' then
     if (select count(*) from kynex_private.posts where author=me and created>now()-interval '1 day')>=15 then raise exception 'rate_limit';end if;
     insert into kynex_private.posts(author,source,sport) values(me,nonce,value) on conflict do nothing;
   elsif action='unpost' then
     delete from kynex_private.posts where id=peer and author=me;
   elsif action in ('like','comment') then
     select author into target from kynex_private.posts where id=peer;
     select id into link from kynex_private.pairs where me in(a,b) and target in(a,b) and me<>target and status='accepted' for update;
     if link is null or nonce is null then raise exception 'unavailable';end if;
     if (select count(*) from kynex_private.responses where member=me and created>now()-interval '1 minute')>=20 then raise exception 'rate_limit';end if;
     insert into kynex_private.responses(post,pair,member,nonce,body) values(peer,link,me,nonce,case when action='comment' then coalesce(btrim(value),'') end) on conflict do nothing;
   else raise exception 'invalid_request';
   end if;
   result:=kynex_private.kynex_social(token,'state',case when action='photo' then peer end);
 else
   result:=kynex_private.kynex_social(token,action,peer,value,nonce);
   if action='delete' then return result;end if;
   select id into me from kynex_private.members where digest=sha256(convert_to(token,'UTF8'));
 end if;
 return result || jsonb_build_object(
 'community',true,
 'sharedStreak',(select streak_count from kynex_private.members where id=me and streak_on=today),
 'streaks',coalesce((select jsonb_object_agg(p.id,m.streak_count) from kynex_private.pairs p join kynex_private.members m on m.id=case when p.a=me then p.b else p.a end where me in(p.a,p.b) and p.status='accepted' and m.streak_on=today and m.streak_count is not null),'{}'),
 'challenge',coalesce((select jsonb_object_agg(p.id,jsonb_build_object(
 'from',today-(extract(isodow from today)::int-1),'until',today+(7-extract(isodow from today)::int),
 'people',(select count(distinct t.author) from kynex_private.posts t where t.author in(p.a,p.b)
 and (t.created at time zone 'America/Sao_Paulo')::date>=today-(extract(isodow from today)::int-1))))
 from kynex_private.pairs p where me in(p.a,p.b) and p.status='accepted' and p.duo),'{}'),
 'directory',(select discoverable from kynex_private.members where id=me),
 'portrait',(select encode(portrait,'base64') from kynex_private.members where id=me),
 'portraits',coalesce((select jsonb_object_agg(p.id,encode(m.portrait,'base64')) from kynex_private.pairs p join kynex_private.members m on m.id=case when p.a=me then p.b else p.a end where me in(p.a,p.b) and p.status='accepted' and m.portrait is not null),'{}'),
 'pictures',coalesce((select jsonb_agg(t.id) from kynex_private.messages t join kynex_private.pairs p on p.id=t.pair where t.pair=peer and me in(p.a,p.b) and p.status='accepted' and t.picture is not null and t.id in (select (j->>'id')::bigint from jsonb_array_elements(result->'messages') j)),'[]'),
 'feed',coalesce((select jsonb_agg(jsonb_build_object(
 'id',q.id,'name',q.alias,'mine',q.author=me,'sport',q.sport,'at',q.created,
 'responses',coalesce((select jsonb_agg(jsonb_build_object('name',r.alias,'text',r.body) order by r.created)
 from (select a.alias,s.created,s.body from kynex_private.responses s join kynex_private.members a on a.id=s.member
 join kynex_private.pairs p on p.id=s.pair and p.status='accepted'
 where s.post=q.id and me in (p.a,p.b) order by s.created desc limit 30) r),'[]')) order by q.created desc)
 from (select t.*,m.alias from kynex_private.posts t join kynex_private.members m on m.id=t.author
 where t.author=me or exists(select 1 from kynex_private.pairs p where me in(p.a,p.b) and t.author in(p.a,p.b) and p.status='accepted')
 order by t.created desc limit 40) q),'[]'));
end $$;
revoke all on function public.kynex_social(text,text,uuid,text,uuid) from public,authenticated,anon;
grant execute on function public.kynex_social(text,text,uuid,text,uuid) to anon;
