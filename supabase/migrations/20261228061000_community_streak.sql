-- 0.5.8 | Preferências e avisos privados. Nenhuma alteração em XP ou contagem de dias.
create table kynex_private.community_preferences (
 owner uuid primary key references auth.users on delete cascade,
 settings jsonb not null
);
create table kynex_private.pair_mutes (
 owner uuid references auth.users on delete cascade,
 pair uuid references kynex_private.pairs on delete cascade,
 primary key(owner,pair)
);
create index pair_mutes_pair on kynex_private.pair_mutes(pair);
-- Uma linha para cada dupla de contas, inclusive se a amizade for refeita.
create table kynex_private.nudge_days (
 first_account uuid references auth.users on delete cascade,
 second_account uuid references auth.users on delete cascade,
 last_day date not null,
 primary key(first_account,second_account), check(first_account<second_account)
);
create index nudge_days_second on kynex_private.nudge_days(second_account);
create table kynex_private.community_notices (
 id bigint generated always as identity primary key,
 owner uuid not null references auth.users on delete cascade,
 pair uuid references kynex_private.pairs on delete cascade,
 kind text not null,
 event_key text not null check(length(event_key) between 1 and 256),
 created timestamptz not null default clock_timestamp(),
 seen boolean not null default false,
 unique(owner,kind,event_key)
);
create index notices_page on kynex_private.community_notices(owner,id desc);
create index notices_unread on kynex_private.community_notices(owner) where not seen;
create index notices_pair on kynex_private.community_notices(pair);
alter table kynex_private.community_preferences enable row level security;
alter table kynex_private.pair_mutes enable row level security;
alter table kynex_private.nudge_days enable row level security;
alter table kynex_private.community_notices enable row level security;
revoke all on kynex_private.community_preferences,kynex_private.pair_mutes,
 kynex_private.nudge_days,kynex_private.community_notices from public,anon,authenticated;

create function kynex_private.preferences_for(acct uuid) returns jsonb
language sql stable set search_path='' as $$
 select coalesce((select settings from kynex_private.community_preferences where owner=acct),
 '{"configured":false,"reminder":false,"time":"18:00","nudges":false,"visible":false,
   "alerts":true,"quietStart":"22:00","quietEnd":"08:00","disabled":[]}'::jsonb)
$$;

-- Horários iguais desativam a janela. Comparação em Brasília, inclusive na virada de dia.
create function kynex_private.notice_allowed(recipient uuid, category text, link uuid,
 local_time time default (now() at time zone 'America/Sao_Paulo')::time)
returns boolean language plpgsql stable set search_path='' as $$
declare cfg jsonb:=kynex_private.preferences_for(recipient);
 qs time:=(cfg->>'quietStart')::time; qe time:=(cfg->>'quietEnd')::time;
begin
 if recipient is null or (cfg->'disabled') ? category or
   (category in ('duo_invite','duo_accepted','nudge') and not (cfg->>'alerts')::boolean) or
   (category='nudge' and not ((cfg->>'configured')::boolean and (cfg->>'nudges')::boolean)) or
   (qs<qe and local_time>=qs and local_time<qe) or
   (qs>qe and (local_time>=qs or local_time<qe)) then return false; end if;
 if link is null then return category<>'nudge'; end if;
 return exists(select from kynex_private.pairs p join kynex_private.members m on m.id in(p.a,p.b)
   where m.account=recipient and p.id=link
    and (p.status='accepted' or (category='friendship_request' and p.status='pending' and m.id=p.b))
    and (category<>'nudge' or p.duo))
   and not exists(select from kynex_private.pair_mutes where owner=recipient and pair=link);
end $$;

-- Para notificações sem pair, o chamador interno valida os direitos no grupo.
create function kynex_private.community_notify(recipient uuid, category text, event_key text, link uuid default null)
returns boolean language plpgsql set search_path='' as $$
begin
 if not kynex_private.notice_allowed(recipient,category,link) then return false; end if;
 insert into kynex_private.community_notices(owner,pair,kind,event_key)
 values(recipient,link,category,event_key) on conflict do nothing;
 if not found then return false; end if;
 -- Uma alteração de amizade ou mensagem já dispara notify_pair.
 if link is null or category in ('reaction','comment','nudge') then
   insert into public.social_signal(owner) values(recipient)
   on conflict(owner) do update set changed=clock_timestamp();
 end if;
 return true;
end $$;

-- O gatilho só envia o tipo do evento, sem nome, texto, imagem ou dado de saúde.
create function kynex_private.notice_on_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare destination uuid; category text; ref text; link uuid;
begin
 if tg_table_name='messages' then
   link:=new.pair; category:='message'; ref:=new.id::text;
   select case when p.a=new.sender then p.b else p.a end into destination
    from kynex_private.pairs p where p.id=link;
 elsif tg_table_name='responses' then
   link:=new.pair; category:=case when new.body is null then 'reaction' else 'comment' end;
   ref:=new.member::text||':'||new.nonce::text;
   select author into destination from kynex_private.posts where id=new.post;
 else
   link:=new.id;
   ref:=link::text||':'||to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM-DD');
   if tg_op='INSERT' and new.status='pending' then
     destination:=new.b; category:='friendship_request';
   elsif tg_op='UPDATE' and new.status='accepted' then
     if old.status='pending' then
       destination:=new.a; category:='friendship_accepted';
     elsif new.proposal is not null and old.proposal is null then
       destination:=case when new.proposal=new.a then new.b else new.a end;
       category:='duo_invite';
     elsif new.duo and not old.duo then
       destination:=old.proposal; category:='duo_accepted';
     end if;
   end if;
 end if;
 if destination is not null then
   perform kynex_private.community_notify(m.account,category,ref,link)
     from kynex_private.members m where m.id=destination and m.account is not null;
 end if;
 return null;
end $$;
create trigger notice_relationship after insert or update of status,proposal,duo on kynex_private.pairs
 for each row execute function kynex_private.notice_on_change();
create trigger notice_message after insert on kynex_private.messages
 for each row execute function kynex_private.notice_on_change();
create trigger notice_response after insert on kynex_private.responses
 for each row execute function kynex_private.notice_on_change();

-- Continuar aceitando a publicação voluntária legada enquanto não houver preferência explícita.
create function kynex_private.check_streak_visibility() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.streak_count is not null and exists(select from kynex_private.community_preferences
    where owner=new.account and settings->>'visible'='false') then raise exception 'unavailable'; end if;
 return new;
end $$;
create trigger check_streak_visibility before update of streak_count on kynex_private.members
 for each row execute function kynex_private.check_streak_visibility();

-- Este filtro impede lembretes em repouso, sem dar crédito ou revelar o motivo.
create function kynex_private.quiet_day(acct uuid,d date)
returns boolean language plpgsql stable set search_path='' as $$
declare day_key text:=to_char(d,'YYYY-MM-DD'); weekdays jsonb; entry jsonb;
begin
 if extract(isodow from d)>5 then return true; end if;
 if exists(select from kynex_private.records where owner=acct and kind='continuity_days'
   and body->>'day'=day_key and body->>'state' in ('protected','blocker','freeze')) then return true; end if;
 select (body->>'days')::jsonb into weekdays from kynex_private.records
   where owner=acct and kind='weekly_rules' and body->>'since'<=day_key
   order by body->>'since' desc limit 1;
 if weekdays @> jsonb_build_array(extract(isodow from d)::int) then return true; end if;
 for entry in select (body->>'payload')::jsonb from kynex_private.records
    where owner=acct and kind='journey_records' and body->>'kind'='event'
      and position(day_key in body->>'payload')>0 loop
    if entry->>'date'=day_key and entry->>'kind' in ('protected','rest') then return true; end if;
 end loop;
 return false;
exception when data_exception then return true;
end $$;

-- Registrar apenas valores observados na relação atual. Não reconstruir dias ausentes.
alter table kynex_private.pairs add column best_duo integer not null default 0 check(best_duo>=0);
create function kynex_private.remember_duo() returns trigger language plpgsql set search_path='' as $$
begin
 new.best_duo:=case when new.duo and new.status='accepted'
   then greatest(new.days,case when old.duo then greatest(old.best_duo,old.days) else 0 end)
   else 0 end;
 return new;
end $$;
revoke all on function kynex_private.remember_duo() from public,anon,authenticated;
create trigger remember_duo before update of days,duo,status on kynex_private.pairs
 for each row execute function kynex_private.remember_duo();

create function kynex_private.duo_detail(p kynex_private.pairs, sender uuid, recipient uuid, d date)
returns jsonb language plpgsql stable set search_path='' as $$
declare active boolean:=p.status='accepted' and p.duo and recipient is not null;
 mine boolean:=active and kynex_private.quiet_day(sender,d);
 theirs boolean:=active and kynex_private.quiet_day(recipient,d);
begin
 return jsonb_build_object('best',case when active then greatest(p.best_duo,p.days) end,
   'mineProtected',mine,'theirsProtected',theirs,
   'muted',exists(select from kynex_private.pair_mutes where owner=sender and pair=p.id),
   'canNudge',active and not mine and not theirs
     and (case when (select id from kynex_private.members where account=recipient)=p.a
       then p.day_a else p.day_b end) is distinct from d
     and not exists(select from kynex_private.participation where owner=recipient and day=d)
     and not exists(select from kynex_private.nudge_days where first_account=least(sender,recipient)
       and second_account=greatest(sender,recipient) and last_day>=d)
     and kynex_private.notice_allowed(recipient,'nudge',p.id));
end $$;

create function kynex_private.community_api(action text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=kynex_private.guard('community',90); me uuid; peer uuid;
 p kynex_private.pairs; d date:=(now() at time zone 'America/Sao_Paulo')::date;
 result jsonb; field text; cursor_id bigint;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>2048
   then raise exception 'invalid_request'; end if;
 if action='preferences' then return kynex_private.preferences_for(u);
 elsif action='save_preferences' then
   if payload - array['configured','reminder','time','nudges','visible','alerts','quietStart','quietEnd','disabled'] <> '{}'::jsonb
     then raise exception 'invalid_request'; end if;
   foreach field in array array['configured','reminder','nudges','visible','alerts'] loop
     if jsonb_typeof(payload->field) is distinct from 'boolean' then raise exception 'invalid_request'; end if;
   end loop;
   foreach field in array array['time','quietStart','quietEnd'] loop
     if jsonb_typeof(payload->field) is distinct from 'string' or
       payload->>field !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'invalid_request'; end if;
   end loop;
   if jsonb_typeof(payload->'disabled') is distinct from 'array' then raise exception 'invalid_request'; end if;
   if jsonb_array_length(payload->'disabled')>12 or exists(
     select from jsonb_array_elements_text(payload->'disabled') t(k)
       where k is null or k not in ('friendship_request','friendship_accepted','duo_invite','duo_accepted',
       'nudge','message','reaction','comment','group_invite','group_membership','group_message','group_event'))
     then raise exception 'invalid_request'; end if;
   insert into kynex_private.community_preferences(owner,settings) values(u,payload)
    on conflict(owner) do update set settings=excluded.settings;
   if payload->>'visible'='false' then
     update kynex_private.members set streak_count=null,streak_on=null where account=u and streak_count is not null;
   end if;
   return payload;
 elsif action='notifications' then
   cursor_id:=(payload->>'before')::bigint;
   select coalesce(jsonb_agg(to_jsonb(t) order by t.id desc),'[]') into result from
    (select n.id,n.kind,n.created as "at",n.seen as "read",n.pair
     from kynex_private.community_notices n left join kynex_private.pairs l on l.id=n.pair
     where n.owner=u and (cursor_id is null or n.id<cursor_id)
       and (n.pair is null or l.status<>'blocked')
     order by n.id desc limit 30) t;
   return result;
 elsif action='read' then
   if payload ? 'id' and jsonb_typeof(payload->'id')<>'number' then raise exception 'invalid_request'; end if;
   cursor_id:=(payload->>'id')::bigint;
   update kynex_private.community_notices set seen=true
     where owner=u and not seen and (cursor_id is null or id=cursor_id);
   return '{"ok":true}';
 end if;
 select id into me from kynex_private.members where account=u;
 if me is null then raise exception 'unavailable'; end if;
 if action='duos' then
   select coalesce(jsonb_object_agg(l.id,kynex_private.duo_detail(l,u,m.account,d)),'{}')
     into result from kynex_private.pairs l join kynex_private.members m
       on m.id=case when me=l.a then l.b else l.a end
     where me in(l.a,l.b) and l.status='accepted';
   return result;
 end if;
 select * into p from kynex_private.pairs
   where id=(payload->>'pair')::uuid and me in(a,b) and status='accepted' for update;
 if not found then raise exception 'unavailable'; end if;
 if action='mute_pair' and jsonb_typeof(payload->'muted')='boolean' then
   if (payload->>'muted')::boolean then
     insert into kynex_private.pair_mutes values(u,p.id) on conflict do nothing;
   else delete from kynex_private.pair_mutes where owner=u and pair=p.id;
   end if;
 elsif action='cancel_duo' and not p.duo and p.proposal is not null then
   update kynex_private.pairs set proposal=null where id=p.id;
 elsif action='end_duo' and p.duo then
   update kynex_private.pairs set duo=false,proposal=null,day_a=null,day_b=null,last_day=null,days=0 where id=p.id;
 elsif action='nudge' then
   select account into peer from kynex_private.members where id=case when me=p.a then p.b else p.a end;
   if not coalesce((kynex_private.duo_detail(p,u,peer,d)->>'canNudge')::boolean,false)
     then raise exception 'unavailable'; end if;
   insert into kynex_private.nudge_days as nd values(least(u,peer),greatest(u,peer),d)
    on conflict(first_account,second_account) do update set last_day=excluded.last_day where nd.last_day<excluded.last_day;
   if not found then raise exception 'unavailable'; end if;
   if not kynex_private.community_notify(peer,'nudge',p.id::text||':'||d::text,p.id)
     then raise exception 'unavailable'; end if;
 else raise exception 'unavailable';
 end if;
 return '{"ok":true}';
end $$;
create function public.community_api(action text,payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select kynex_private.community_api(action,payload)
$$;
revoke all on function kynex_private.preferences_for(uuid),
 kynex_private.notice_allowed(uuid,text,uuid,time),
 kynex_private.community_notify(uuid,text,text,uuid),
 kynex_private.notice_on_change(),
 kynex_private.check_streak_visibility(),
 kynex_private.quiet_day(uuid,date),
 kynex_private.duo_detail(kynex_private.pairs,uuid,uuid,date),
 kynex_private.community_api(text,jsonb),public.community_api(text,jsonb)
 from public,anon,authenticated;
grant execute on function kynex_private.community_api(text,jsonb),public.community_api(text,jsonb)
 to authenticated;
