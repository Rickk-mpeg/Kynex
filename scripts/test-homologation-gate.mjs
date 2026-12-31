import { test } from 'node:test';
import assert from 'node:assert/strict';
import { releaseChannel, verifyHomologation } from './homologation-gate.mjs';
const version = '0.6.0-alpha.1';
const main = { GITHUB_REF: 'refs/heads/main' };
const restricted = { ...main, KYNEX_HOMOLOGATION: '1' };
test('public and main reject pending legal review; restricted mode is explicit and version-scoped', () => {
  for (const env of [main, { KYNEX_FINAL_RELEASE: '1' }, { ...restricted, KYNEX_FINAL_RELEASE: '1' }])
    assert.throws(() => releaseChannel({ version, pending: true, env }));
  assert.equal(releaseChannel({ version, pending: true, env: restricted }), 'restricted');
  assert.equal(releaseChannel({ version, pending: true, env: {} }), 'preview');
  assert.throws(() => releaseChannel({ version: '0.6.0-alpha.2', pending: true, env: restricted }));
  assert.throws(() => releaseChannel({ version, pending: false, env: restricted }));
});
const env = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://ujjanxahcznhbwvvwcgx.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
};
const redirect = 'https://shy-leaf-7dad.cloudflareaccess.com/cdn-cgi/access/login/kynex.hcordeirobrito.workers.dev';
const mock = ({ exposed = false, redirectTo = redirect, admitted = 6, enabled = true, deniedLegal = false } = {}) =>
  async (url, options) => {
    assert.equal(options.redirect, 'manual');
    if (url.includes('/rest/v1/')) return new Response(JSON.stringify({ enabled, admitted }), { status: 200 });
    if (/\/(privacidade\/|termos\/|release.json)$/.test(url)) return new Response('ok', { status: deniedLegal ? 403 : 200 });
    return new Response(null, { status: exposed ? 200 : 302, headers: { location: redirectTo } });
  };
test('controlled deployment requires both verified services', async () => {
  await verifyHomologation({ env, request: mock() });
  for (const bad of [{ exposed: true }, { redirectTo: 'https://example.com' }, { admitted: 7 }, { enabled: false }, { deniedLegal: true }])
    await assert.rejects(verifyHomologation({ env, request: mock(bad) }));
  await assert.rejects(verifyHomologation({ env: { ...env, EXPO_PUBLIC_SUPABASE_URL: 'https://example.com' }, request: mock() }));
});
