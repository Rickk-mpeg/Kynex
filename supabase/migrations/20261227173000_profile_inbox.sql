-- O perfil e o identificador são confirmados juntos. Reenvios não sobrescrevem o nome.
create function public.finish_profile(expected uuid, candidate text, display_label text, zone text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare u uuid := auth.uid(); result jsonb; saved public.profiles;
begin
 if u is null or u is distinct from expected then raise exception 'invalid_session'; end if;
 if char_length(btrim(coalesce(display_label,''))) not between 1 and 60 or zone is null
 then raise exception 'invalid_profile'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text, 1));
 result := public.account_identity('claim', candidate);
 if result ? 'error' then return result; end if;
 insert into public.profiles(id, display_name, timezone) values (u,btrim(display_label),zone)
 on conflict(id) do nothing;
 select * into strict saved from public.profiles where id=u;
 return jsonb_build_object('id',saved.id,'display_name',saved.display_name,'timezone',saved.timezone);
end $$;
revoke all on function public.finish_profile(uuid,text,text,text) from public,anon;
grant execute on function public.finish_profile(uuid,text,text,text) to authenticated;

-- O marcador de leitura pertence ao leitor. Uma página não inclui os bytes das fotos.
create table kynex_private.receipts(
 member uuid references kynex_private.members(id) on delete cascade,
 pair uuid references kynex_private.pairs(id) on delete cascade,
 seen bigint not null check(seen>0), primary key(member,pair)
);
create index receipts_pair on kynex_private.receipts(pair);
alter table kynex_private.receipts enable row level security;
revoke all on kynex_private.receipts from public,anon,authenticated;

create function kynex_private.inbox(expected uuid, conversation uuid, older_than bigint, through_id bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kynex_private.guard('inbox',90); me uuid; page jsonb := '[]'; counts jsonb;
begin
 if u is distinct from expected then raise exception 'invalid_session';end if;
 select id into me from kynex_private.members where account=u;
 if me is null then raise exception 'unavailable';end if;
 if conversation is not null then
   perform 1 from kynex_private.pairs where id=conversation and me in (a,b)
     and status='accepted' for share;
   if not found then raise exception 'unavailable';end if;
   if through_id is not null then
     if not exists(select from kynex_private.messages where pair=conversation and id=through_id)
     then raise exception 'invalid_request';end if;
     insert into kynex_private.receipts as r values(me,conversation,through_id)
     on conflict(member,pair) do update set seen=excluded.seen where r.seen<excluded.seen;
   end if;
   if older_than is not null then
     select coalesce(jsonb_agg(to_jsonb(q) order by q.id desc),'[]') into page from
       (select id,body,sent as "at",sender=me as mine,picture is not null as photo
        from kynex_private.messages where pair=conversation and id<older_than order by id desc limit 50) q;
   end if;
 end if;
 select coalesce(jsonb_object_agg(p.id, c.n),'{}') into counts
 from kynex_private.pairs p left join kynex_private.receipts r on r.pair=p.id and r.member=me
 cross join lateral (select count(*) as n from
  (select 1 from kynex_private.messages m where m.pair=p.id and m.id>coalesce(r.seen,0)
    and m.sender<>me limit 100) unread) c
 where me in(p.a,p.b) and p.status='accepted' and c.n>0;
 return jsonb_build_object('unread',counts,'messages',page);
end $$;

create function public.social_inbox(expected uuid, conversation uuid default null,
 older_than bigint default null, through_id bigint default null)
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.inbox(expected,conversation,older_than,through_id)
$$;
revoke all on function public.social_inbox(uuid,uuid,bigint,bigint),
 kynex_private.inbox(uuid,uuid,bigint,bigint) from public,anon;
grant execute on function public.social_inbox(uuid,uuid,bigint,bigint),
 kynex_private.inbox(uuid,uuid,bigint,bigint) to authenticated;
