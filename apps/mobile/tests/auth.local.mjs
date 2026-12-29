import { syncProfile } from '../src/data/profile.ts';
import { revokeOtherSessions } from '../src/data/deviceSessions.ts';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { createClient } from '@supabase/supabase-js';
import { callback, parseCallback, validConfig } from '../src/data/protocol.ts';

const api = 'http://127.0.0.1:54321';
const mail = 'http://127.0.0.1:54324/api/v1';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!key || !validConfig(api, key, true)) {
  throw new Error('Configure a chave pública da instância local em apps/mobile/.env.');
}
const client = createClient(api, key, {
  auth: { flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false },
});
const { auth } = client;
const email = 'kynex-' + randomUUID() + '@example.com';
const password = randomUUID();
async function request(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data;
}

const used = new Set();
async function confirmEmail() {
  for (let attempt = 0; attempt < 25; attempt++) {
    await wait(400);
    const { messages } = await (await fetch(mail + '/messages')).json();
    const message = messages.find(
      (item) => !used.has(item.ID) && item.To.some((to) => to.Address === email),
    );
    if (!message) continue;
    used.add(message.ID);
    const { HTML } = await (await fetch(mail + '/message/' + message.ID)).json();
    const link = new URL(HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&'));
    if (
      !['127.0.0.1', 'localhost'].includes(link.hostname) ||
      link.port !== '54321' ||
      link.protocol !== 'http:' ||
      link.pathname !== '/auth/v1/verify'
    ) {
      throw new Error('O link recebido não corresponde ao Supabase local.');
    }
    link.hostname = '127.0.0.1';
    const response = await fetch(link, { redirect: 'manual' });
    const params = parseCallback(response.headers.get('location') ?? '');
    assert.ok(params, 'Retorno PKCE ausente');
    return request(auth.exchangeCodeForSession(params.code, { flowId: params.flowId }));
  }
  throw new Error('Mensagem não encontrada no Mailpit local.');
}

await request(auth.signUp({ email, password, options: { emailRedirectTo: callback } }));
const confirmed = await confirmEmail();
assert.ok(confirmed.session);
const profile = { id: confirmed.user.id, display_name: 'Teste', timezone: 'America/Sao_Paulo' };
assert.equal(await syncProfile(client, profile.id, null), null);
assert.deepEqual(await syncProfile(client, profile.id, profile), profile);
assert.deepEqual(
  await syncProfile(client, profile.id, { ...profile, display_name: 'Reenvio' }),
  profile,
);
const leave = () => request(auth.signOut({ scope: 'local' }));
await leave();
await request(auth.signInWithPassword({ email, password }));
assert.equal((await request(auth.getUser())).user.id, confirmed.user.id);
assert.deepEqual(await syncProfile(client, profile.id, null), profile);
await leave();
await wait(2100);
await request(auth.resetPasswordForEmail(email, { redirectTo: callback }));
const reset = await confirmEmail();
assert.equal(reset.redirectType, 'recovery');
const updated = randomUUID();
await request(auth.updateUser({ password: updated }));
await leave();
await request(auth.signInWithPassword({ email, password: updated }));
const other = createClient(api, key, {
  auth: { flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
});
const otherSession = await request(other.auth.signInWithPassword({ email, password: updated }));
assert.equal(otherSession.user.id, confirmed.user.id);
assert.deepEqual(await syncProfile(other, profile.id, null), profile);
const renamed = { ...profile, display_name: 'Teste em outro aparelho' };
await request(other.from('profiles').update({ display_name: renamed.display_name }).eq('id', profile.id));
assert.deepEqual(await syncProfile(client, profile.id, null), renamed);
await revokeOtherSessions(auth, confirmed.user.id);
assert.equal((await request(auth.getUser())).user.id, confirmed.user.id);
assert.ok((await other.auth.refreshSession()).error, 'Outra sessão deveria ter refresh revogado');
await leave();
console.log('Conta local verificada, acesso encerrado e senha recuperada.');
