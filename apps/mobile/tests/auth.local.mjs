import { requestEmailChange } from '../src/data/emailChange.ts';
import { syncProfile } from '../src/data/profile.ts';
import { revokeOtherSessions } from '../src/data/deviceSessions.ts';
import { randomUUID } from 'node:crypto';
import { admitLocalAccount } from './localAdmission.mjs';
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
async function followLink(recipient) {
  for (let attempt = 0; attempt < 25; attempt++) {
    await wait(400);
    const { messages } = await (await fetch(mail + '/messages')).json();
    const message = messages.find(
      (item) => !used.has(item.ID) && item.To.some((to) => to.Address === recipient),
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
    const location = response.headers.get('location') ?? '';
    assert.ok(location.startsWith(callback) && !location.includes('error='), 'Retorno local inválido');
    return location;
  }
  throw new Error('Mensagem não encontrada no Mailpit local.');
}

async function confirmEmail() {
  const params = parseCallback(await followLink(email));
  assert.ok(params, 'Retorno PKCE ausente');
  return request(auth.exchangeCodeForSession(params.code, { flowId: params.flowId }));
}

await request(auth.signUp({ email, password, options: { emailRedirectTo: callback } }));
const confirmed = await confirmEmail();
assert.ok(confirmed.session);
const profile = { id: confirmed.user.id, display_name: 'Teste', timezone: 'America/Sao_Paulo' };
// Uma conta confirmada por Auth, mas não admitida, não acessa o aplicativo.
const admission = await request(client.rpc('homologation_status'));
assert.equal(admission.enabled, true);
assert.equal((await client.rpc('account_identity', { op: 'get' })).error?.message,
  'homologation_required');
assert.ok((await client.from('profiles').insert(profile)).error);
assert.equal((await request(client.rpc('account_data', {
  expected: profile.id, operation: 'export',
}))).email, email);
admitLocalAccount(profile.id);
assert.equal((await request(client.rpc('homologation_status'))).admitted, admission.admitted + 1);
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
const sessions = await request(client.rpc('session_summary', { expected: profile.id }));
assert.ok(sessions.total >= 2);
assert.equal(sessions.sessions[0].current, true);
assert.ok(sessions.sessions.some(s => !s.current));
assert.ok((await client.rpc('session_summary', { expected: randomUUID() })).error);
const support = await request(client.rpc('support_api', { expected: profile.id, op: 'status' }));
assert.deepEqual(support, { enabled: false, admin: false });
assert.ok((await client.rpc('support_api', { expected: profile.id, op: 'queue' })).error);
await revokeOtherSessions(auth, confirmed.user.id);
assert.equal((await request(auth.getUser())).user.id, confirmed.user.id);
assert.ok((await other.auth.refreshSession()).error, 'Outra sessão deveria ter refresh revogado');
// Only a random disposable account, using loopback GoTrue and Mailpit.
const isolated = () => createClient(api, key, {
  auth: { storageKey: randomUUID(), flowType: 'pkce', autoRefreshToken: false,
    detectSessionInUrl: false, persistSession: false },
}).auth;
const nextEmail = 'kynex-' + randomUUID() + '@example.com';
await wait(2100);
await requestEmailChange(auth, isolated, profile.id, updated, nextEmail, callback);
await followLink(email);
assert.equal((await request(auth.getUser())).user.email, email);
await followLink(nextEmail);
assert.equal((await request(auth.getUser())).user.email, nextEmail);
await leave();
const changed = await request(auth.signInWithPassword({ email: nextEmail, password: updated }));
assert.equal(changed.user.id, profile.id);
const data = (operation, expected = profile.id) => client.rpc('account_data', { operation, expected });
assert.ok((await data('export', randomUUID())).error);
const own = await request(data('export'));
assert.equal(own.profile.id, profile.id);
assert.equal(own.email, nextEmail);
assert.ok((await data('delete', randomUUID())).error);
assert.equal((await request(data('delete'))).removed, true);
assert.ok((await auth.getUser()).error, 'O usuário removido não pode ser consultado');
assert.ok((await auth.refreshSession({ refresh_token: changed.session.refresh_token })).error,
  'Não deve ser possível renovar a sessão de uma conta removida');
console.log('Recuperação, sincronização, sessões, confirmação dupla, exportação e remoção locais verificadas.');
