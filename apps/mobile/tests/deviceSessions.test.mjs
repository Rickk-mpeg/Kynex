import test from 'node:test';
import assert from 'node:assert/strict';
import { revokeOtherSessions } from '../src/data/deviceSessions.ts';

function mock({ owner = 'owner-a', getError = null, sessionError = null, token = 'synthetic-token', revokeError = null } = {}) {
  const calls = [];
  return {
    calls,
    auth: {
      async getSession() { return { data: { session: token ? { access_token: token } : null }, error: sessionError }; },
      async getUser(jwt) { calls.push(['verify', jwt]); return { data: { user: owner ? { id: owner } : null }, error: getError }; },
      admin: { async signOut(jwt, scope) { calls.push(['revoke', jwt, scope]); return { error: revokeError }; } },
    },
  };
}
test('revocation is bound to the verified token and excludes current session', async () => {
  const { auth, calls } = mock();
  await revokeOtherSessions(auth, 'owner-a');
  assert.deepEqual(calls, [['verify', 'synthetic-token'], ['revoke', 'synthetic-token', 'others']]);
});
test('wrong, missing or unauthorized session never reaches revocation', async () => {
  for (const options of [{ owner: 'owner-b' }, { owner: null }, { token: '' }, { getError: Error('network') }, { sessionError: Error('expired') }]) {
    const { auth, calls } = mock(options);
    await assert.rejects(revokeOtherSessions(auth, 'owner-a'), /invalid_session/);
    assert.equal(calls.some(([op]) => op === 'revoke'), false);
  }
});
test('server error is not reported as success', async () => {
  const { auth } = mock({ revokeError: Error('not available') });
  await assert.rejects(revokeOtherSessions(auth, 'owner-a'), /not available/);
});
