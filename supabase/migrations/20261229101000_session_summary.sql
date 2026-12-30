-- Own session metadata only. No token, IP or user agent.
create function kynex_private.session_summary(expected uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('session_summary',10);
 current_id text:=auth.jwt()->>'session_id';
begin
 if u is distinct from expected or current_id is null then raise exception 'invalid_session';end if;
 if not exists(select from auth.sessions where user_id=u and id::text=current_id)
 then raise exception 'invalid_session';end if;
 return jsonb_build_object('total',(select count(*) from auth.sessions where user_id=u),
  'sessions',coalesce((select jsonb_agg(to_jsonb(s)) from
    (select created_at as created,id::text=current_id as current
     from auth.sessions where user_id=u order by (id::text=current_id) desc,created_at desc limit 50)s),'[]'));
end$$;
create function public.session_summary(expected uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.session_summary(expected)
$$;
revoke all on function public.session_summary(uuid),kynex_private.session_summary(uuid) from public,anon;
grant execute on function public.session_summary(uuid),kynex_private.session_summary(uuid) to authenticated;
