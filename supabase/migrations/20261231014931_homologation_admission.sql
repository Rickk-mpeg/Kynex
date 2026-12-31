-- Homologação fechada enquanto a revisão jurídica estiver pendente.
-- Sem bypass ou admissão automática: o operador inclui apenas UUIDs autorizados.
-- A lista começa vazia em qualquer instalação e nunca usa metadados editáveis.
create table kynex_private.homologation_accounts(
 account uuid primary key references auth.users(id) on delete cascade
);
alter table kynex_private.homologation_accounts enable row level security;
revoke all on kynex_private.homologation_accounts from public,anon,authenticated;

create function kynex_private.homologation_admitted() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from kynex_private.homologation_accounts a
  where a.account=(select auth.uid()))
$$;
revoke all on function kynex_private.homologation_admitted() from public,anon,authenticated;
grant execute on function kynex_private.homologation_admitted() to authenticated;

-- O guard comum cobre todas as operações autenticadas (incluindo RPCs internas),
-- exceto direitos do titular: exportação e exclusão seguem as verificações já existentes.
create or replace function kynex_private.guard(bucket_name text, maximum int) returns uuid
language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); n int;
begin
 if u is null or not exists(select from auth.users where id=u and email_confirmed_at is not null)
 then raise exception 'invalid_session'; end if;
 if bucket_name is distinct from 'privacy' and not kynex_private.homologation_admitted()
 then raise exception 'homologation_required';end if;
 insert into kynex_private.limits as l values(u,bucket_name,date_trunc('minute',now()),1)
 on conflict(account,bucket) do update set minute=excluded.minute,
 uses=case when l.minute=excluded.minute then l.uses+1 else 1 end returning uses into n;
 if n>maximum then raise exception 'rate_limit'; end if;
 return u;
end $$;
revoke all on function kynex_private.guard(text,int) from public,anon,authenticated;

-- REST e Realtime não passam pelo guard: políticas restritivas se somam
-- às políticas originais de titularidade. Não se tornam uma alternativa permissiva.
create policy homologation_gate on public.profiles as restrictive
 for all to authenticated using ((select kynex_private.homologation_admitted()))
 with check ((select kynex_private.homologation_admitted()));
create policy homologation_gate on public.activity_archive as restrictive
 for all to authenticated using ((select kynex_private.homologation_admitted()))
 with check ((select kynex_private.homologation_admitted()));
create policy homologation_gate on public.social_signal as restrictive
 for select to authenticated using ((select kynex_private.homologation_admitted()));

-- O adaptador de token legado continua disponível internamente para a RPC
-- autenticada. Não é uma via de entrada alternativa ao controle de acesso.
revoke all on function public.kynex_social(text,text,uuid,text,uuid) from public,anon,authenticated;

-- Smoke de homologação: nenhuma credencial, UUID, e-mail ou dado de perfil.
-- A lista só fica acessível ao operador. O estado publicado confirma que as
-- políticas e a revogação do RPC legado estão instaladas; não substitui QA.
create function public.homologation_status() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'enabled',
  (select count(*)=4 from pg_catalog.pg_class where relrowsecurity and oid in
    ('kynex_private.homologation_accounts'::regclass,'public.profiles'::regclass,
     'public.activity_archive'::regclass,'public.social_signal'::regclass))
  and not has_table_privilege('anon','kynex_private.homologation_accounts','select,insert,update,delete')
  and not has_table_privilege('authenticated','kynex_private.homologation_accounts','select,insert,update,delete')
  and (select count(*)=3 from pg_catalog.pg_policy p
    where p.polname='homologation_gate' and not p.polpermissive
    and p.polrelid in ('public.profiles'::regclass,'public.activity_archive'::regclass,'public.social_signal'::regclass))
  and not has_function_privilege('anon','public.kynex_social(text,text,uuid,text,uuid)','execute')
  and not has_function_privilege('authenticated','public.kynex_social(text,text,uuid,text,uuid)','execute'),
  'admitted',(select count(*) from kynex_private.homologation_accounts)
 )
$$;
revoke all on function public.homologation_status() from public,anon,authenticated;
grant execute on function public.homologation_status() to anon,authenticated;
