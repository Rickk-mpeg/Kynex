-- Exporta apenas chamados enviados pelo titular e mantém exclusão por cascata.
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
   'community',kynex_private.community_export(u,m),
   'support',coalesce((select jsonb_agg(to_jsonb(t)-'owner'-'closed_by' order by t.created) from kynex_private.support_tickets t where owner=u),'[]'));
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
