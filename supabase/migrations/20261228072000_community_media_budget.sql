-- Uma instrução atômica também quando a CLI executa o arquivo por comandos.
-- LOCK, inventário e gatilhos precisam compartilhar a mesma transação.
do $install_budget$
begin
-- Reserva lógica configurável do piloto. Não representa a cota total do provedor.
create table kynex_private.community_media_budget(
 singleton boolean primary key default true check(singleton),
 used_bytes bigint not null check(used_bytes>=0),
 ceiling_bytes bigint not null default 67108864 check(ceiling_bytes>0)
);
alter table kynex_private.community_media_budget enable row level security;
revoke all on kynex_private.community_media_budget from public,anon,authenticated;

-- Isolar o inventário da instalação concorrente de gatilhos na mesma transação.
lock table kynex_private.community_groups,kynex_private.posts,kynex_private.group_content
 in share row exclusive mode;
insert into kynex_private.community_media_budget(used_bytes)
 select coalesce((select sum(octet_length(avatar)) from kynex_private.community_groups),0)
      + coalesce((select sum(octet_length(picture)) from kynex_private.posts),0)
      + coalesce((select sum(octet_length(picture)) from kynex_private.group_content),0);

create function kynex_private.community_media_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare previous int:=0; incoming int:=0; delta int;
begin
 if tg_table_name='community_groups' then
   if tg_op<>'INSERT' then previous:=coalesce(octet_length(old.avatar),0); end if;
   if tg_op<>'DELETE' then incoming:=coalesce(octet_length(new.avatar),0); end if;
 else
   if tg_op<>'INSERT' then previous:=coalesce(octet_length(old.picture),0); end if;
   if tg_op<>'DELETE' then incoming:=coalesce(octet_length(new.picture),0); end if;
 end if;
 delta:=incoming-previous;
 if delta=0 then return null; end if;
 -- A atualização condicional serializa envios simultâneos. Liberações continuam disponíveis.
 update kynex_private.community_media_budget set used_bytes=used_bytes+delta
 where singleton and (delta<0 or (used_bytes+delta)::numeric*100<ceiling_bytes::numeric*90);
 if not found then raise exception 'community_media_limit';end if;
 return null;
end $$;
revoke all on function kynex_private.community_media_change() from public,anon,authenticated;
create trigger community_avatar_budget after insert or update of avatar or delete
 on kynex_private.community_groups for each row execute function kynex_private.community_media_change();
create trigger group_picture_budget after insert or update of picture or delete
 on kynex_private.group_content for each row execute function kynex_private.community_media_change();
create trigger friend_picture_budget after insert or update of picture or delete
 on kynex_private.posts for each row execute function kynex_private.community_media_change();
end
$install_budget$;
