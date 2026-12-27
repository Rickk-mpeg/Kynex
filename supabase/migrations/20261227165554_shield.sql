-- Only the authenticated owner can request a portable copy. No digest, password,
-- session or information about another account's private profile is returned.
create function kynex_private.account_data(expected uuid, operation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('privacy',5); m uuid;
begin
 if u is distinct from expected then raise exception 'invalid_session';end if;
 select id into m from kynex_private.members where account=u;
 if operation='export' then
  return jsonb_build_object('profile',(select to_jsonb(p) from public.profiles p where id=u),
   'username',(select handle from kynex_private.handles where account=u),
   'email',(select email from auth.users where id=u),
   'records',(select jsonb_agg(to_jsonb(r)-'owner' order by r.rev) from kynex_private.records r where owner=u),
   'archive',(select jsonb_agg(payload) from public.activity_archive where owner=u),
   'social',(select jsonb_build_object('name',alias,'discoverable',discoverable,'portrait',encode(portrait,'base64')) from kynex_private.members where id=m),
   'friends',(select jsonb_agg(jsonb_build_object('name',b.alias,'id',p.id,'status',p.status,'duo',p.duo,'days',p.days))
     from kynex_private.pairs p join kynex_private.members b on b.id=case when p.a=m then p.b else p.a end where m in(p.a,p.b) and p.status<>'blocked'),
   'messages',(select jsonb_agg(jsonb_build_object('pair',pair,'time',sent,'text',body,'rgb',encode(picture,'base64'))) from kynex_private.messages where sender=m),
   'posts',(select jsonb_agg(to_jsonb(p)-'author') from kynex_private.posts p where author=m),
   'responses',(select jsonb_agg(to_jsonb(r)-'member') from kynex_private.responses r where member=m));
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
create function public.account_data(expected uuid,operation text)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.account_data(expected,operation)
$$;
revoke all on function kynex_private.account_data(uuid,text),public.account_data(uuid,text) from public,anon;
grant execute on function kynex_private.account_data(uuid,text),public.account_data(uuid,text) to authenticated;
-- Deny new unsolicited legacy requests to migrated accounts unless searchable.
create function kynex_private.protect_contact() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from kynex_private.members b where b.id=new.b and b.account is not null and
   (not b.discoverable or not exists(select from kynex_private.members a where a.id=new.a and a.account is not null))) then
   raise exception 'invalid_request';end if;
 return new;
end$$;
revoke all on function kynex_private.protect_contact() from public,anon,authenticated;
create trigger restrict_requests before insert on kynex_private.pairs for each row execute function kynex_private.protect_contact();

