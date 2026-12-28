-- 0.5.7. Recalcula a dupla no fuso de Brasília sem expor exercícios ou o motivo
-- da proteção. Preserva os IDs, o aceite e a semente das duplas migradas da 0.4.
create or replace function kynex_private.refresh_duo(pair_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
 p kynex_private.pairs;
 x uuid;
 y uuid;
 today date := (now() at time zone 'America/Sao_Paulo')::date;
 start_day date;
 last_break date;
 score int;
 dx date;
 dy date;
 covered_until date;
begin
 select * into p from kynex_private.pairs
   where id=pair_id and duo and status='accepted' for update;
 if not found then return; end if;
 select account into x from kynex_private.members where id=p.a;
 select account into y from kynex_private.members where id=p.b;
 if x is null or y is null then return; end if;
 start_day:=coalesce(p.automatic_from,today);
 if p.automatic_from is null then
   p.inherited_days:=case when p.last_day>=today-1 then p.days else 0 end;
   if p.last_day=today then start_day:=today+1; end if;
 end if;
 -- O dia em aberto não quebra a sequência. Proteção não gera participação.
 -- Só datas já encerradas podem usar o estado individual sincronizado.
 with calendar as (
   select start_day+n as d from generate_series(0,today-start_day-1) n
 ), protected as (
   select owner,body->>'day' as d from kynex_private.records
    where owner in (x,y) and kind='continuity_days'
      and body->>'state' in ('protected','freeze','blocker')
 )
 select max(c.d) into last_break from calendar c
 where extract(isodow from c.d)<6 and exists(
   select from (values(x),(y)) as participants(uid)
   where not exists(select from kynex_private.participation a where a.owner=uid and a.day=c.d)
     and not exists(select from protected r where r.owner=uid and r.d=to_char(c.d,'YYYY-MM-DD'))
 );
 select max(day) filter (where owner=x), max(day) filter (where owner=y)
   into dx,dy from kynex_private.participation
   where owner in (x,y) and day between start_day and today;
 select count(*)::int into score
   from kynex_private.participation a join kynex_private.participation b using(day)
   where a.owner=x and b.owner=y and a.day between coalesce(last_break+1,start_day) and today;
 if last_break is null then score:=score+p.inherited_days; end if;
 -- last_day é o último dia coberto. Apenas day_a e day_b indicam conclusão real.
 if score>0 then
   covered_until:=case when (dx=today and dy=today) or start_day>today then today else today-1 end;
 end if;
 if start_day>today then dx:=p.day_a; dy:=p.day_b; end if;
 update kynex_private.pairs
   set automatic_from=start_day,inherited_days=p.inherited_days,
       day_a=dx,day_b=dy,last_day=covered_until,days=score
   where id=pair_id and (automatic_from,inherited_days,day_a,day_b,last_day,days)
     is distinct from (start_day,p.inherited_days,dx,dy,covered_until,score);
end $$;
revoke all on function kynex_private.refresh_duo(uuid) from public,anon,authenticated;

-- Se uma proteção atrasada chegou após os treinos, o resultado deve ser o mesmo
-- que na ordem normal. Ao voltar do fim de semana pode não haver nenhuma escrita
-- de treino. A atualização da sessão Social cobre essa virada sem polling novo.
create function kynex_private.reconcile_duos() returns trigger
language plpgsql security definer set search_path='' as $$
declare pid uuid; acct uuid; today date:=(now() at time zone 'America/Sao_Paulo')::date;
 rollover boolean:=tg_table_name='members'; closed_day text;
begin
 if rollover then
   acct:=new.account;
 else
   acct:=new.owner;
   closed_day:=new.body->>'day';
   if tg_op='UPDATE' and closed_day is null then closed_day:=old.body->>'day'; end if;
   if closed_day is null or closed_day>=to_char(today,'YYYY-MM-DD') then return null; end if;
 end if;
 for pid in
   select p.id from kynex_private.pairs p join kynex_private.members m on m.id in(p.a,p.b)
   where m.account=acct and p.duo and p.status='accepted' and p.automatic_from is not null
     and case when rollover then p.days>0 and p.last_day<today-1
              else to_char(p.automatic_from,'YYYY-MM-DD')<=closed_day end
   order by p.id
 loop
   perform kynex_private.refresh_duo(pid);
 end loop;
 return null;
end $$;
revoke all on function kynex_private.reconcile_duos() from public,anon,authenticated;
create trigger duo_closed_day after insert or update of body on kynex_private.records
 for each row when (new.kind='continuity_days') execute function kynex_private.reconcile_duos();
create trigger duo_rollover after update of digest on kynex_private.members
 for each row when (new.account is not null) execute function kynex_private.reconcile_duos();
-- Recuperação de um registro anteriormente vazio. O gatilho antigo já trata INSERT.
create trigger duo_restored_activity after update of body on kynex_private.records
 for each row when (old.body is null and new.body is not null and new.kind in ('strength_records','tracks'))
 execute function kynex_private.on_activity();
