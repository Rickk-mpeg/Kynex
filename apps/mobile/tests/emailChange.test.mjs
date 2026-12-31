import test from 'node:test';
import assert from 'node:assert/strict';
import { requestEmailChange } from '../src/data/emailChange.ts';

const owner = 'qa-a';
const user = { id: owner, email: 'old@example.com', email_confirmed_at: 'ok', identities: [{ provider: 'email' }] };
const email = 'new@example.com';
const callback = 'kynex://auth';
function exercise(options = {}) {
  const calls = [];
  let checks = 0;
  const active = {
    async getUser() {
      checks++;
      const identity = checks === 2 && options.changed ? { id: 'qa-b' } : { ...user, ...options.user };
      return { data: { user: identity } };
    },
  };
  const isolated = () => ({
    async signInWithPassword(credentials) {
      calls.push('verify');
      assert.deepEqual(credentials, { email: user.email, password: 'synthetic' });
      if (options.invalid) return { error: Error(), data: { session: null, user: null } };
      return { data: { session: { user }, user: options.signed ?? user } };
    },
    async updateUser(input, config) {
      calls.push('update');
      assert.deepEqual(input, { email });
      assert.deepEqual(config, { emailRedirectTo: callback });
      if (options.offline) throw Error('offline');
      return { data: { user: { ...user, new_email: options.missing ? undefined : email } } };
    },
    async signOut({ scope }) { calls.push(scope); return { error: null }; },
    async dispose() { calls.push('dispose'); },
  });
  return { calls, run: () => requestEmailChange(active, isolated, owner, 'synthetic', options.address ?? ' New@Example.com ', callback) };
}
test('troca de e-mail depende de confirmação e encerra somente a sessão isolada', async () => {
  const { calls, run } = exercise();
  await run();
  assert.deepEqual(calls, ['verify', 'update', 'local', 'dispose']);
});
test('impede reautenticação se endereço, titular ou método não forem válidos', async () => {
  for (const options of [{ address: user.email }, { address: 'x@' }, { user: { email_confirmed_at: null } },
    { user: { id: 'qa-b' } }, { user: { identities: [{provider: 'google'}] } },
    { user: { factors: [{ status: 'verified' }] } }]) {
    const { calls, run } = exercise(options);
    await assert.rejects(run);
    assert.deepEqual(calls, []);
  }
});
test('recusa credencial inválida, outra conta ou troca de usuário entre abas', async () => {
  for (const options of [{ invalid: true }, { signed: { id: 'qa-b' } }, { changed: true }]) {
    const { calls, run } = exercise(options);
    await assert.rejects(run);
    assert.deepEqual(calls, ['verify', 'local', 'dispose']);
  }
});
test('falha de rede ou resposta sem novo e-mail nunca resulta em confirmação', async () => {
  for (const options of [{ offline: true }, { missing: true }]) {
    const { calls, run } = exercise(options);
    await assert.rejects(run);
    assert.deepEqual(calls, ['verify', 'update', 'local', 'dispose']);
  }
});
