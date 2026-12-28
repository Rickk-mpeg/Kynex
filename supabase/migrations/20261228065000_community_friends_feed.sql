-- Estende o feed existente; mantém posts e responses legados.
alter table kynex_private.posts add column body text check(length(body) between 1 and 500),
 add column picture bytea check(octet_length(picture)=172800);
alter table kynex_private.posts drop constraint posts_sport_check;
alter table kynex_private.posts add constraint posts_sport_check check(sport in ('Musculação','Corrida','Caminhada','Pedal','Texto')),
 add constraint posts_text_content check(sport<>'Texto' or body is not null or picture is not null);
create table kynex_private.feed_reports (
 id uuid primary key default gen_random_uuid(),
 reporter uuid references kynex_private.members on delete set null,
 target uuid not null, comment_member uuid,
 reason text not null check(reason in ('harassment','inappropriate','spam','privacy','other')),
 evidence text, created timestamptz not null default now(),
 unique nulls not distinct(reporter,target,comment_member)
);
alter table kynex_private.feed_reports enable row level security;
revoke all on kynex_private.feed_reports from public,anon,authenticated;

create function public.friends_feed(action text,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('friends_feed',90); me uuid; p kynex_private.posts;
 post_id uuid; writer uuid; nonce_id uuid; link uuid; msg text; kind text; photo text;
 cursor_id uuid; cursor_time timestamptz; reason_val text; evidence_val text; comment_by uuid;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>240000 then raise exception 'invalid_request';end if;
 select id into me from kynex_private.members where account=u for update;
 if me is null then raise exception 'unavailable';end if;
 if action='list' then
   cursor_id:=(payload->>'beforeId')::uuid; cursor_time:=(payload->>'beforeAt')::timestamptz;
   return coalesce((select jsonb_agg(to_jsonb(q) order by q.at desc,q.id desc) from (
     select t.id,t.created as at,t.sport,t.body,t.picture is not null as photo,t.author=me as mine,
       m.alias as name,encode(m.portrait,'base64') as avatar,
       exists(select from kynex_private.responses r where r.post=t.id and r.member=me and r.body is null) as reacted
     from kynex_private.posts t join kynex_private.members m on m.id=t.author
     where (t.author=me or exists(select from kynex_private.pairs p1 where p1.status='accepted' and me in(p1.a,p1.b) and t.author in(p1.a,p1.b)))
       and (cursor_time is null or (t.created,t.id)<(cursor_time,cursor_id))
     order by t.created desc,t.id desc limit 20) q),'[]');
 elsif action='publish' then
   nonce_id:=(payload->>'nonce')::uuid;kind:=coalesce(payload->>'sport','Texto');
   msg:=nullif(btrim(payload->>'body'),'');photo:=nullif(payload->>'photo','');
   if nonce_id is null or (kind='Texto' and msg is null and photo is null) or (photo is not null and (length(photo)<>230400 or photo !~ '^[A-Za-z0-9+/]+$')) then raise exception 'invalid_request';end if;
   select * into p from kynex_private.posts where author=me and source=nonce_id;
   if found then return jsonb_build_object('id',p.id);end if;
   if (select count(*) from kynex_private.posts where author=me and created>now()-interval '1 day')>=15 then raise exception 'rate_limit';end if;
   if photo is not null and (select count(*) from kynex_private.posts where author=me and picture is not null and created>now()-interval '1 day')>=5 then raise exception 'rate_limit';end if;
   insert into kynex_private.posts(author,source,sport,body,picture) values(me,nonce_id,kind,msg,decode(photo,'base64')) returning id into post_id;
   return jsonb_build_object('id',post_id);
 end if;
 post_id:=(payload->>'post')::uuid;
 select * into p from kynex_private.posts x where x.id=post_id for update;
 if not found then raise exception 'unavailable';end if;
 if p.author<>me then
   select id into link from kynex_private.pairs x where x.status='accepted' and me in(x.a,x.b) and p.author in(x.a,x.b) for update;
   if not found then raise exception 'unavailable';end if;
 end if;
 if action='photo' then
   if p.picture is null then raise exception 'unavailable';end if;
   return jsonb_build_object('rgb',replace(encode(p.picture,'base64'),chr(10),''));
 elsif action='comments' then
   cursor_time:=(payload->>'beforeAt')::timestamptz; cursor_id:=(payload->>'beforeId')::uuid;
   return coalesce((select jsonb_agg(to_jsonb(q) order by q.at desc,q.id desc) from (
     select r.nonce as id,r.member as writer,r.created as at,r.body,m.alias as name,r.member=me as mine
     from kynex_private.responses r join kynex_private.members m on m.id=r.member
     join kynex_private.pairs rel on rel.id=r.pair and rel.status='accepted'
     where r.post=post_id and r.body is not null and me in(rel.a,rel.b)
       and (cursor_time is null or (r.created,r.nonce)<(cursor_time,cursor_id))
     order by r.created desc,r.nonce desc limit 20) q),'[]');
 elsif action='remove' then
   if p.author<>me then raise exception 'unavailable';end if;
   delete from kynex_private.posts where id=post_id;
 elsif action in ('react','comment') then
   if link is null then raise exception 'unavailable';end if;
   if action='react' and payload->>'active'='false' then
     delete from kynex_private.responses where post=post_id and member=me and body is null;
   else
     nonce_id:=(payload->>'nonce')::uuid;msg:=case when action='comment' then nullif(btrim(payload->>'body'),'') end;
     if nonce_id is null or (action='comment' and msg is null) then raise exception 'invalid_request';end if;
     if (select count(*) from kynex_private.responses where member=me and created>now()-interval '1 minute')>=20 then raise exception 'rate_limit';end if;
     insert into kynex_private.responses(post,pair,member,nonce,body) values(post_id,link,me,nonce_id,msg) on conflict do nothing;
   end if;
 elsif action='delete_comment' then
   nonce_id:=(payload->>'id')::uuid;writer:=(payload->>'writer')::uuid;
   delete from kynex_private.responses where post=post_id and nonce=nonce_id and member=writer and body is not null and (member=me or p.author=me);
   if not found then raise exception 'unavailable';end if;
 elsif action='report' then
   reason_val:=payload->>'reason';
   if reason_val is null or reason_val not in ('harassment','inappropriate','spam','privacy','other') then raise exception 'invalid_request';end if;
   if payload ? 'id' then
     nonce_id:=(payload->>'id')::uuid;comment_by:=(payload->>'writer')::uuid;
     select r.body into evidence_val from kynex_private.responses r join kynex_private.pairs rel on rel.id=r.pair and rel.status='accepted'
       where r.post=post_id and r.nonce=nonce_id and r.member=comment_by and me in(rel.a,rel.b);
     if not found or evidence_val is null then raise exception 'unavailable';end if;
   else nonce_id:=post_id;evidence_val:=p.body;end if;
   insert into kynex_private.feed_reports(reporter,target,comment_member,reason,evidence)
     values(me,nonce_id,comment_by,reason_val,evidence_val) on conflict do nothing;
 else raise exception 'invalid_request';end if;
 return '{"ok":true}';
end $$;
revoke all on function public.friends_feed(text,jsonb) from public,anon,authenticated;
grant execute on function public.friends_feed(text,jsonb) to authenticated;
