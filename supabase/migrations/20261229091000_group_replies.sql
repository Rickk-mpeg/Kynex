-- Uma referência por mensagem; a visibilidade do autor da origem é revalidada em toda leitura.
alter table kynex_private.group_content add column reply_to bigint references kynex_private.group_content on delete set null;
create index group_content_reply on kynex_private.group_content(reply_to) where reply_to is not null;
alter table kynex_private.group_content add check(reply_to is null or kind='message');

-- Preserva as verificações, limites, moderação, notificação e paginação de Community.
create or replace function kynex_private.group_content_api(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('group_content',90); me uuid; gid uuid; role_name text;
 item kynex_private.group_content; parent_item kynex_private.group_content;
 item_id bigint; before_id bigint; parent_ref bigint; reply_ref bigint; nonce uuid; content_kind text;
 message_body text; activity_name text; rgb text; photo_data bytea; reason_name text; enabled boolean;
 result jsonb; limit_row kynex_private.group_content_limits; target_account uuid;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>240000 then raise exception 'invalid_request';end if;
 select id into me from kynex_private.members where account=u;
 if me is null then raise exception 'unavailable';end if;
 gid:=(payload->>'group')::uuid;
 -- Serializa escritas com mudanças de membros e moderação; leituras não bloqueiam umas às outras.
 if action in ('chat','feed','comments','photo','post_photo') then
   perform 1 from kynex_private.community_groups where id=gid for share;
 else
   perform 1 from kynex_private.community_groups where id=gid for update;
 end if;
 if not found or not kynex_private.group_access(gid,me) then raise exception 'unavailable';end if;
 select m.role into role_name from kynex_private.group_members m where m.group_id=gid and m.member_id=me;
 if payload?'id' then item_id:=(payload->>'id')::bigint; end if;
 if action in ('photo','post_photo','comments','comment','react','delete','report','read') then
   select * into item from kynex_private.group_content c where c.group_id=gid and c.id=item_id;
   if not found or not kynex_private.content_visible(gid,me,item) then raise exception 'unavailable';end if;
 end if;
 if action in ('chat','feed','comments') then
   before_id:=(payload->>'before')::bigint;
   if action='comments' and item.kind<>'post' then raise exception 'unavailable';end if;
   content_kind:=case action when 'chat' then 'message' when 'feed' then 'post' else 'comment' end;
   select coalesce(jsonb_agg(to_jsonb(q) order by q.id desc),'[]') into result from (
    select c.id,c.body,c.created as "at",coalesce(m.alias,'Conta removida') as username,
      case when m.id=me or (exists(select from kynex_private.group_members gm
        where gm.member_id=m.id and gm.group_id=gid) and exists(select from kynex_private.pairs p
        where p.status='accepted' and m.id in(p.a,p.b) and me in(p.a,p.b)))
        then replace(encode(m.portrait,'base64'),E'\n','') end as avatar,
      coalesce(c.author=me,false) as mine,c.picture is not null as photo,c.activity,
      (select jsonb_build_object('id',p.id,'body',left(p.body,100),'username',coalesce(pm.alias,'Conta removida'))
       from kynex_private.group_content p left join kynex_private.members pm on pm.id=p.author
       where c.reply_to=p.id and p.kind='message' and kynex_private.content_visible(gid,me,p)) as reply,
      (select count(*) from kynex_private.group_reactions r
       where r.group_id=gid and r.post_id=c.id and not kynex_private.group_blocked(me,r.member_id)) as "reactionCount",
      exists(select from kynex_private.group_reactions r
       where r.group_id=gid and r.post_id=c.id and r.member_id=me) as reacted
    from kynex_private.group_content c left join kynex_private.members m on m.id=c.author
    where c.group_id=gid and c.kind=content_kind and (before_id is null or c.id<before_id)
      and (content_kind<>'comment' or c.parent_id=item_id)
      and kynex_private.content_visible(gid,me,c)
    order by c.id desc limit 30
   ) q;
   return result;
 elsif action in ('photo','post_photo') then
   if item.kind<>(case action when 'photo' then 'message' else 'post' end) or item.picture is null
      then raise exception 'unavailable';end if;
   return jsonb_build_object('rgb',replace(encode(item.picture,'base64'),E'\n',''));
 elsif action='read' then
   if item.kind<>'message' then raise exception 'unavailable';end if;
   insert into kynex_private.group_receipts as r(group_id,member_id,seen) values(gid,me,item_id)
    on conflict(group_id,member_id) do update set seen=excluded.seen where r.seen<excluded.seen;
   return '{"ok":true}';
 elsif action in ('send','post','comment') then
   content_kind:=case action when 'send' then 'message' else action end;
   nonce:=(payload->>'nonce')::uuid;
   if nonce is null then raise exception 'invalid_request';end if;
   message_body:=btrim(coalesce(payload->>'body',''));
   activity_name:=nullif(payload->>'activity','');
   rgb:=nullif(payload->>'photo','');
   if content_kind='comment' then
     if item.kind<>'post' or activity_name is not null or rgb is not null then raise exception 'invalid_request';end if;
     parent_ref:=item.id;
   end if;
   if length(message_body)>(case when content_kind='post' then 1000 else 500 end)
      or (content_kind<>'post' and activity_name is not null)
      or (activity_name is not null and activity_name not in ('Musculação','Corrida','Caminhada','Pedal'))
      or (rgb is not null and (length(rgb)<>230400 or rgb !~ '^[A-Za-z0-9+/]+$'))
      or (message_body='' and activity_name is null and rgb is null)
      then raise exception 'invalid_request';end if;
   if rgb is not null then photo_data:=decode(rgb,'base64');end if;
   if action='comment' then parent_item:=item; end if;
   if payload?'replyTo' then
     reply_ref:=(payload->>'replyTo')::bigint;
     if content_kind<>'message' or reply_ref is null or not exists(
       select from kynex_private.group_content c where c.group_id=gid and c.id=reply_ref
         and c.kind='message' and kynex_private.content_visible(gid,me,c))
       then raise exception 'invalid_request';end if;
   end if;
   select * into item from kynex_private.group_content c where c.group_id=gid and c.author=me and c.request_id=nonce;
   if found then
     if item.kind<>content_kind or item.parent_id is distinct from parent_ref or item.reply_to is distinct from reply_ref then raise exception 'invalid_request';end if;
     return jsonb_build_object('ok',true,'id',item.id);
   end if;
   -- Guard row serializes all content calls for this account and limits media even if a group is deleted.
   insert into kynex_private.group_content_limits as l(account,day,entries,photos)
    values(u,(now() at time zone 'America/Sao_Paulo')::date,1,case when rgb is null then 0 else 1 end)
    on conflict(account,day) do update set entries=l.entries+1,photos=l.photos+excluded.photos
    returning * into limit_row;
   if limit_row.entries>150 or limit_row.photos>10 then raise exception 'rate_limit';end if;
   insert into kynex_private.group_content(group_id,author,kind,parent_id,request_id,body,activity,picture,reply_to)
     values(gid,me,content_kind,parent_ref,nonce,message_body,activity_name,photo_data,reply_ref) returning id into item_id;
   perform kynex_private.group_content_signal(gid);
   if content_kind='message' then
     perform kynex_private.community_notify(m.account,'group_message','group_msg:'||item_id::text)
       from kynex_private.group_members g join kynex_private.members m on m.id=g.member_id
       where g.group_id=gid and g.member_id<>me and not g.chat_muted and kynex_private.group_access(gid,g.member_id);
   elsif content_kind='comment' and parent_item.author is distinct from me then
     select m.account into target_account from kynex_private.group_members g join kynex_private.members m on m.id=g.member_id
     where g.group_id=gid and g.member_id=parent_item.author and not g.muted and kynex_private.group_access(gid,g.member_id);
     perform kynex_private.community_notify(target_account,'comment','group_comment:'||item_id::text);
   end if;
   return jsonb_build_object('ok',true,'id',item_id);
 elsif action='react' then
   if item.kind<>'post' or (payload?'active' and jsonb_typeof(payload->'active') is distinct from 'boolean') then raise exception 'invalid_request';end if;
   enabled:=coalesce((payload->>'active')::boolean,true);
   if enabled then
     insert into kynex_private.group_reactions(group_id,post_id,member_id) values(gid,item_id,me) on conflict do nothing;
     if found then
       perform kynex_private.group_content_signal(gid);
       if item.author is distinct from me then
       select m.account into target_account from kynex_private.group_members g join kynex_private.members m on m.id=g.member_id
       where g.group_id=gid and g.member_id=item.author and not g.muted and kynex_private.group_access(gid,g.member_id);
       perform kynex_private.community_notify(target_account,'reaction','group_react:'||item_id::text||':'||me::text);
       end if;
     end if;
   else
     delete from kynex_private.group_reactions r where r.group_id=gid and r.post_id=item_id and r.member_id=me;
     if found then perform kynex_private.group_content_signal(gid);end if;
   end if;
   return '{"ok":true}';
 elsif action='delete' then
   if payload->>'type' is distinct from item.kind or
      (item.author is distinct from me and role_name not in ('owner','admin')) then raise exception 'unavailable';end if;
   -- An administrator cannot remove another administrator/owner's content.
   if item.author is distinct from me and role_name='admin' and exists(select from kynex_private.group_members m
     where m.group_id=gid and m.member_id=item.author and m.role in ('owner','admin')) then raise exception 'unavailable';end if;
   update kynex_private.group_content c set removed=true,body='',activity=null,picture=null
      where c.group_id=gid and (c.id=item_id or c.parent_id=item_id);
   delete from kynex_private.group_reactions r where r.group_id=gid and r.post_id=item_id;
   perform kynex_private.group_content_signal(gid);
   return '{"ok":true}';
 elsif action='report' then
   reason_name:=payload->>'reason';
   if payload->>'type' is distinct from item.kind or reason_name is null or
      reason_name not in ('harassment','inappropriate','spam','privacy','other') then raise exception 'invalid_request';end if;
   insert into kynex_private.group_content_reports(group_id,source_id,reporter,author,kind,reason,evidence,image_hash)
    values(gid,item_id,me,item.author,item.kind,reason_name,item.body,sha256(item.picture))
    on conflict(source_id,reporter) do nothing;
   return '{"ok":true}';
 else raise exception 'unavailable';end if;
end $$;
