-- A proteção acompanha as contas Auth mesmo quando o perfil Social é removido.
create table kynex_private.contact_blocks(
 first_account uuid references auth.users on delete cascade,
 second_account uuid references auth.users on delete cascade,
 primary key(first_account,second_account), check(first_account<second_account)
);
create index blocks_second on kynex_private.contact_blocks(second_account);
alter table kynex_private.contact_blocks enable row level security;
revoke all on kynex_private.contact_blocks from public,anon,authenticated;

create function kynex_private.retain_block() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into kynex_private.contact_blocks
 select least(x.account,y.account),greatest(x.account,y.account)
 from kynex_private.members x join kynex_private.members y on y.id=new.b
 where x.id=new.a and x.account is not null and y.account is not null
 on conflict do nothing;
 return null;
end $$;
create trigger retain_block after insert or update of status on kynex_private.pairs
 for each row when (new.status='blocked') execute function kynex_private.retain_block();

insert into kynex_private.contact_blocks
 select least(x.account,y.account),greatest(x.account,y.account)
 from kynex_private.pairs p join kynex_private.members x on x.id=p.a
 join kynex_private.members y on y.id=p.b
 where p.status='blocked' and x.account is not null and y.account is not null
 on conflict do nothing;

-- Um bloqueio interno não é uma solicitação. Pedidos mantêm as regras da 0.5.7.
create or replace function kynex_private.protect_contact() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='blocked' then return new;end if;
 if exists(select from kynex_private.members b where b.id=new.b and b.account is not null and
   (not b.discoverable or not exists(select from kynex_private.members a where a.id=new.a and a.account is not null))) or
 exists(select from kynex_private.members x join kynex_private.members y on y.id=new.b
   join kynex_private.contact_blocks b on b.first_account=least(x.account,y.account)
     and b.second_account=greatest(x.account,y.account) where x.id=new.a)
 then raise exception 'invalid_request';end if;
 return new;
end $$;
create function kynex_private.restore_blocks() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- Um vínculo de perfil legado também pode completar o segundo UUID de uma dupla.
 insert into kynex_private.contact_blocks
 select least(new.account,m.account),greatest(new.account,m.account)
 from kynex_private.pairs p join kynex_private.members m on m.id=case when p.a=new.id then p.b else p.a end
 where new.id in (p.a,p.b) and p.status='blocked' and m.account is not null
 on conflict do nothing;
 perform 1 from kynex_private.contact_blocks where new.account in (first_account,second_account)
 order by first_account,second_account for update;
 insert into kynex_private.pairs(a,b,status)
 select new.id,m.id,'blocked' from kynex_private.contact_blocks b
 join kynex_private.members m on m.account=case when b.first_account=new.account then b.second_account else b.first_account end
 where new.account in (b.first_account,b.second_account)
 on conflict (least(a,b),greatest(a,b)) do update set status='blocked'
 where kynex_private.pairs.status<>'blocked';
 return null;
end $$;
create trigger restore_blocks after insert or update of account on kynex_private.members
 for each row when (new.account is not null) execute function kynex_private.restore_blocks();
revoke all on function kynex_private.retain_block(),kynex_private.restore_blocks(),
 kynex_private.protect_contact() from public,anon,authenticated;
