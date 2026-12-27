import { light, dark } from '../src/ui/colors.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import database from './database.cjs';
import { localStore, migrate } from '../src/data/local.ts';
import {
  matchesSession,
  networkAvailable,
  parseCallback,
  validConfig,
} from '../src/data/protocol.ts';

const a = { id: 'a', display_name: "D'Ávila", timezone: 'America/Sao_Paulo' };
const b = { id: 'b', display_name: 'B', timezone: 'UTC' };

test('migração repetida conserva perfil, tema e pendência offline', () => {
  const db = database();
  migrate(db);
  localStore(db).save(a, true, 'dark');
  migrate(db);
  const store = localStore(db);
  assert.deepEqual(store.read('a'), { id: 'a', profile: a, pending: true, theme: 'dark' });
  store.save(a, false);
  store.save(a, false);
  assert.equal(store.read('a').pending, false);
  assert.equal(store.read('a').theme, 'dark');
});

test('logout elimina somente os dados do proprietário', () => {
  const db = database();
  migrate(db);
  const store = localStore(db);
  store.save(a, true, 'light');
  store.save(b, true, 'dark');
  store.clear('a');
  assert.deepEqual(store.read('a'), { id: 'a', theme: 'system', pending: false, profile: null });
  assert.deepEqual(store.read('b'), { id: 'b', theme: 'dark', pending: true, profile: b });
});

test('falha na última escrita reverte a transação inteira', () => {
  const db = database();
  migrate(db);
  const store = localStore(db);
  store.save(a, false, 'system');
  assert.throws(() => store.save({ ...a, display_name: 'Outro' }, true, 'inválido'));
  assert.equal(store.read('a').pending, false);
  assert.deepEqual(store.read('a').profile, a);
  assert.throws(() => store.save({ ...a, display_name: '   ' }, true));
});

test('recusa downgrade de esquema', () => {
  const db = database();
  db.execSync('PRAGMA user_version = 8');
  assert.throws(() => migrate(db));
});

test('aceita somente retorno PKCE esperado e sem tokens no fragmento', () => {
  assert.deepEqual(parseCallback('kynex://auth?code=xyz&sb_flow_id=abc'), {
    code: 'xyz',
    flowId: 'abc',
  });
  for (const url of [
    'https://auth?code=x',
    'kynex://auth.evil?code=x',
    'kynex://auth?error=expired',
    'kynex://auth?code=x&code=y',
    'kynex://auth?code=x#access_token=x',
    'kynex://auth/other?code=x',
  ]) {
    assert.equal(parseCallback(url), null);
  }
});

test('HTTP local apenas em debug e rejeição de chave secreta', () => {
  const key = 'sb_publishable_test';
  assert.equal(validConfig('http://10.0.2.2:54321', key, true), true);
  assert.equal(validConfig('http://10.0.2.2:54321', key, false), false);
  assert.equal(validConfig('https://test.supabase.co', 'sb_secret_test', true), false);
  assert.equal(validConfig('https://test.supabase.co', key, false), true);
});

test('distingue rede ausente, sem acesso e conectada', () => {
  assert.equal(networkAvailable(false, undefined), false);
  assert.equal(networkAvailable(true, false), false);
  assert.equal(networkAvailable(true, true), true);
});

test('não abre o cache com credenciais corrompidas ou de outra conta', () => {
  const session = JSON.stringify({ user: { id: 'a' }, access_token: 'x', refresh_token: 'y' });
  assert.equal(matchesSession(session, 'a'), true);
  assert.equal(matchesSession(session, 'b'), false);
  assert.equal(matchesSession('{', 'a'), false);
  assert.equal(matchesSession(null, 'a'), false);
});

function luminance(hex) {
  const [red, green, blue] = hex
    .slice(1)
    .match(/../g)
    .map((value) => {
      const channel = Number.parseInt(value, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test('contraste AA de texto, ações e contornos de campos nos dois temas', () => {
  for (const palette of [light, dark]) {
    for (const bg of [palette.bg, palette.paper]) {
      for (const color of [palette.ink, palette.muted, palette.error, palette.accent]) {
        assert.ok(contrast(color, bg) >= 4.5, color + ' sobre ' + bg);
      }
      assert.ok(contrast(palette.line, bg) >= 3, palette.line + ' sobre ' + bg);
    }
    assert.ok(contrast(palette.accent, palette.soft) >= 3);
  }
  assert.ok(contrast('#FFFFFF', '#6938CD') >= 4.5);
});

test('web authentication callbacks are limited to this origin and one code', async () => {
  const { webCallback } = await import('../src/data/protocol.ts');
  const root = 'https://example.org';
  assert.equal(webCallback(root + '/conta/?code=hello', root).code, 'hello');
  for (const u of [
    'https://other.example/conta/?code=x',
    root + '/?code=x',
    root + '/conta/?code=x&code=y',
    root + '/conta/?code=x#access_token=y',
  ])
    assert.equal(webCallback(u, root), null);
});
