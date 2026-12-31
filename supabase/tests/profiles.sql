begin;
create extension if not exists pgtap with schema extensions;
select plan(8);
insert into auth.users(id,email_confirmed_at) values
  ('00000000-0000-4000-8000-000000000001',now()),
  ('00000000-0000-4000-8000-000000000002',now());
insert into kynex_private.homologation_accounts(account)
 values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select lives_ok($$insert into public.profiles(id, display_name, timezone)
  values (auth.uid(), 'A', 'America/Sao_Paulo')$$, 'A cria perfil');
select throws_ok($$insert into public.profiles(id, display_name, timezone)
  values ('00000000-0000-4000-8000-000000000002','B','UTC')$$,
  '42501', null, 'A não cria perfil de B');
select throws_ok($$update public.profiles set id = '00000000-0000-4000-8000-000000000002'$$,
  '42501', null, 'Proprietário imutável');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
insert into public.profiles(id, display_name, timezone) values (auth.uid(), 'B', 'UTC');
select results_eq('select display_name from public.profiles', $$values ('B'::text)$$, 'B vê apenas B');
select is_empty($$update public.profiles set display_name = 'X' where display_name = 'A' returning id$$,
  'B não altera A');
select is_empty($$delete from public.profiles where display_name = 'A' returning id$$, 'B não exclui A');
select lives_ok($$update public.profiles set display_name = 'Teste' where id = auth.uid()$$, 'B altera B');
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'Visitante sem acesso');
select * from finish();
rollback;
