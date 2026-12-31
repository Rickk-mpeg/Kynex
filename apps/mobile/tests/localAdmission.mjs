// Somente testes descartáveis: não usa chave de serviço, URL externa ou credenciais do app.
import { execFileSync } from 'node:child_process';

export function admitLocalAccount(account) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(account)) {
    throw new Error('UUID da fixture local inválido.');
  }
  // O mesmo container local do projeto iniciado por Supabase CLI na CI.
  // O operador de produção jamais executa esta helper para gerenciar admissões reais.
  execFileSync('docker', [
    'exec', '-i', 'supabase_db_kynex', 'psql', '-U', 'postgres', '-d', 'postgres',
    '-v', 'ON_ERROR_STOP=1', '-v', 'account=' + account,
  ], {
    input: "insert into kynex_private.homologation_accounts(account) select id from auth.users where id=:'account'::uuid and email_confirmed_at is not null on conflict do nothing;\n",
    stdio: ['pipe', 'ignore', 'pipe'],
  });
}
