-- Apenas PGlite descartável de scripts/test-db.mjs. Nunca executar em produção.
-- Mantém os testes existentes sobre usuários sintéticos autorizados, depois de
-- test-homologation-admission.sql provar negação padrão e ausência de bypass.
insert into kynex_private.homologation_accounts(account)
 select id from auth.users on conflict do nothing;
create function kynex_private.qa_admit_fixture() returns trigger
language plpgsql set search_path='' as $$
begin insert into kynex_private.homologation_accounts(account) values(new.id);return new;end
$$;
create trigger qa_admit_fixture after insert on auth.users
 for each row execute function kynex_private.qa_admit_fixture();
