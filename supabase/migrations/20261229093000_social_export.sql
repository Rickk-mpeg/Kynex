-- Inclui apenas as preferências, respostas e cópias enviadas pelo titular. Sinais efêmeros não são exportados.
create or replace function kynex_private.community_export(u uuid, m uuid)
returns jsonb language sql stable security invoker set search_path=''
begin atomic
 with accessible as (
   select g.group_id,g.role,g.muted,g.chat_muted,g.joined
   from kynex_private.group_members g
   where g.member_id=m and kynex_private.group_access(g.group_id,m)
 )
 select jsonb_build_object(
   'version',1,
   'preferences',(select jsonb_object_agg(k,v)
     from kynex_private.community_preferences p cross join lateral jsonb_each(p.settings) s(k,v)
     where p.owner=u and k in ('configured','reminder','time','nudges','visible','alerts','quietStart','quietEnd','disabled')),
   -- event_key pode identificar terceiros ou convites. Respeitar bloqueios também na cópia.
   'notices',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'at',n.created,'read',n.seen,'pair',n.pair) order by n.id)
     from kynex_private.community_notices n left join kynex_private.pairs p on p.id=n.pair
     where n.owner=u and (n.pair is null or (m in (p.a,p.b) and p.status<>'blocked'))),'[]'),
   'mutedPairs',coalesce((select jsonb_agg(t.pair order by t.pair)
     from kynex_private.pair_mutes t join kynex_private.pairs p on p.id=t.pair
     where t.owner=u and m in (p.a,p.b) and p.status='accepted'),'[]'),
   'receipts',coalesce((select jsonb_agg(jsonb_build_object('pair',r.pair,'seen',r.seen) order by r.pair)
     from kynex_private.receipts r join kynex_private.pairs p on p.id=r.pair
     where r.member=m and m in (p.a,p.b) and p.status='accepted'),'[]'),
   'chatPreferences',coalesce((select jsonb_agg(jsonb_build_object('pair',c.pair,'muted',c.muted,
      'shareReads',c.share_reads,'shareTyping',c.share_typing,'sharedSeen',c.shared_seen) order by c.pair)
      from kynex_private.chat_preferences c join kynex_private.pairs p on p.id=c.pair
      where c.member=m and m in(p.a,p.b) and p.status='accepted'),'[]'),
   'memberships',coalesce((select jsonb_agg(jsonb_build_object('group',a.group_id,'role',a.role,
     'muted',a.muted,'chatMuted',a.chat_muted,'joined',a.joined,'seen',r.seen) order by a.group_id)
     from accessible a left join kynex_private.group_receipts r on r.group_id=a.group_id and r.member_id=m),'[]'),
   'content',coalesce((select jsonb_agg(jsonb_build_object('group',c.group_id,'id',c.id,'kind',c.kind,
     'parent',c.parent_id,'replyTo',c.reply_to,'text',c.body,'activity',c.activity,'time',c.created,
     'rgb',replace(encode(c.picture,'base64'),chr(10),'')) order by c.id)
     from accessible a join kynex_private.group_content c on c.group_id=a.group_id
     where c.author=m and kynex_private.content_visible(a.group_id,m,c)),'[]'),
   'reactions',coalesce((select jsonb_agg(jsonb_build_object('group',r.group_id,'post',r.post_id) order by r.post_id)
     from accessible a join kynex_private.group_reactions r on r.group_id=a.group_id
     join kynex_private.group_content c on c.group_id=r.group_id and c.id=r.post_id
     where r.member_id=m and kynex_private.content_visible(a.group_id,m,c)),'[]'),
   -- Outros administradores podem editar títulos e descrições, mesmo de eventos criados pelo titular.
   'events',coalesce((select jsonb_agg(jsonb_build_object('group',e.group_id,'id',e.id,
     'createdByMe',e.creator is not distinct from m,'answer',t.response) order by e.id)
     from accessible a join kynex_private.group_events e on e.group_id=a.group_id
     left join kynex_private.group_attendance t on t.event_id=e.id and t.member_id=m
     where e.creator=m or t.member_id=m),'[]')
 );
end;
revoke all on function kynex_private.community_export(uuid,uuid) from public,anon,authenticated;

-- Assinatura, grants, guard e ramo de exclusão de Shield preservados.
create or replace function kynex_private.account_data(expected uuid, operation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('privacy',5); m uuid;
begin
 if u is distinct from expected then raise exception 'invalid_session';end if;
 select id into m from kynex_private.members where account=u;
 if operation='export' then
  return jsonb_build_object(
   'profile',(select jsonb_build_object('id',id,'display_name',display_name,'locale',locale,
     'timezone',timezone,'created_at',created_at,'updated_at',updated_at) from public.profiles where id=u),
   'username',(select handle from kynex_private.handles where account=u),
   'email',(select email from auth.users where id=u),
   'records',(select jsonb_agg(jsonb_build_object('kind',kind,'key',key,'body',body,'rev',rev) order by rev)
     from kynex_private.records where owner=u),
   'archive',(select jsonb_agg(payload) from public.activity_archive where owner=u),
   'social',(select jsonb_build_object('name',alias,'discoverable',discoverable,'portrait',encode(portrait,'base64')) from kynex_private.members where id=m),
   'friends',(select jsonb_agg(jsonb_build_object('name',b.alias,'id',p.id,'status',p.status,'duo',p.duo,'days',p.days))
     from kynex_private.pairs p join kynex_private.members b on b.id=case when p.a=m then p.b else p.a end where m in(p.a,p.b) and p.status<>'blocked'),
   'messages',(select jsonb_agg(jsonb_build_object('pair',pair,'time',sent,'text',body,'replyTo',reply_to,'sharedFicha',shared_ficha,'rgb',encode(picture,'base64'))) from kynex_private.messages where sender=m),
   'posts',(select jsonb_agg(jsonb_build_object('id',id,'source',source,'sport',sport,'created',created,
     'body',body,'picture',picture)) from kynex_private.posts where author=m),
   'responses',(select jsonb_agg(jsonb_build_object('post',post,'pair',pair,'nonce',nonce,'body',body,'created',created))
     from kynex_private.responses where member=m),
   'community',kynex_private.community_export(u,m));
 elsif operation='delete' then
   if not exists(select from jsonb_array_elements(auth.jwt()->'amr') e
      where e->>'method'='password' and to_timestamp((e->>'timestamp')::bigint) between now()-interval '5 minutes' and now()+interval '30 seconds')
      then raise exception 'recent_login_required';end if;
   delete from auth.users where id=u;
   if not found then raise exception 'invalid_session';end if;
   return '{"removed":true}';
 end if;
 raise exception 'invalid_request';
end$$;
