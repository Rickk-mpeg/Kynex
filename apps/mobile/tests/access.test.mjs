import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { webCallback } from '../src/data/protocol.ts';
import {
  accessError,
  availability,
  validReturn,
  googleAvailable,
  googleTarget,
  callbackError,
  invalidLink,
  validHandle,
  normalizeHandle,
} from '../src/data/access.ts';

const origin = 'https://example.org',
  base = 'https://example.supabase.co',
  key = 'sb_publishable_test';
test('Google fica indisponível sem confirmação explícita do serviço', async () => {
  for (const value of [false, null, 1, 'true', true]) {
    assert.equal(
      await googleAvailable(base, key, async (url, init) => {
        assert.equal(url, base + '/auth/v1/settings');
        assert.equal(init.cache, 'no-store');
        return Response.json({ external: { google: value } });
      }),
      value === true,
    );
  }
  assert.equal(
    await googleAvailable(base, key, async () => {
      throw Error();
    }),
    false,
  );
  assert.equal(
    await googleAvailable(base, key, async () =>
      Response.json({ external: { google: true } }, { status: 403 }),
    ),
    false,
  );
});
test('SDK cria PKCE S256, associa o retorno e troca o código uma vez', async () => {
  const storage = new Map();
  let calls = 0;
  const client = createClient(base, key, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: false,
      autoRefreshToken: false,
      experimental: { appendPkceFlowIdToRedirects: true },
      storage: {
        getItem: (k) => storage.get(k) ?? null,
        setItem: (k, v) => storage.set(k, v),
        removeItem: (k) => storage.delete(k),
      },
    },
    global: {
      fetch: async (url, init) => {
        assert.match(String(url), /token\?grant_type=pkce/);
        const payload = JSON.parse(init.body);
        assert.ok(payload.code_verifier);
        assert.equal(payload.auth_code, 'temporary');
        calls++;
        return Response.json({
          access_token: 'example',
          refresh_token: 'test',
          expires_in: 3600,
          token_type: 'bearer',
          user: { id: 'user-a' },
        });
      },
    },
  });
  const { data } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: origin + '/conta/', skipBrowserRedirect: true },
  });
  const target = new URL(googleTarget(data.url, base, origin, data.flowId));
  const callback = webCallback(target.searchParams.get('redirect_to') + '&code=temporary', origin);
  const marker = data.flowId + '.1000';
  assert.equal(validReturn(marker, callback.flowId, 1200), true);
  assert.equal(validReturn(marker, 'another', 1200), false);
  assert.equal(validReturn(marker, callback.flowId, 602000), false);
  assert.throws(() =>
    googleTarget(data.url.replace('example.supabase.co', 'bad.invalid'), base, origin, data.flowId),
  );
  const exchange = () =>
    client.auth.exchangeCodeForSession(callback.code, { flowId: callback.flowId });
  assert.equal((await exchange()).data.session?.user.id, 'user-a');
  assert.ok((await exchange()).error);
  assert.equal(calls, 1);
});
test('retornos inválidos, cancelados e ambíguos', () => {
  assert.match(callbackError(new URL(origin + '/conta/#error=access_denied')), /cancelada/);
  assert.equal(callbackError(new URL(origin + '/conta/?error=server_error')), invalidLink);
  assert.equal(webCallback(origin + '/conta/?code=a&sb_flow_id=b&sb_flow_id=c', origin), null);
  assert.equal(webCallback(origin + '/conta/?code=a&error_code=bad', origin), null);
});
test('mensagens distinguem conflito, sessão, permissão, cadastro, servidor e rede', () => {
  assert.equal(validHandle(normalizeHandle(' RICK_1 ')), true);
  assert.equal(validHandle('0Rick'), false);
  const cases = [
    availability({ available: true }),
    availability({ available: false }),
    availability({ error: 'invalid_handle' }),
    accessError({ code: '42501' }),
    accessError({ status: 401 }),
    accessError({ message: 'Failed to fetch' }),
    accessError({ code: 'PGRST202' }),
    accessError(null),
    accessError({ code: 'invalid_credentials' }),
    accessError({ code: 'email_not_confirmed' }),
  ];
  assert.equal(new Set(cases).size, cases.length);
});
