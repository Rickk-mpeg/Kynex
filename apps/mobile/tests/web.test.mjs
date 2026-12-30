import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import init from 'sql.js';
import { adapt } from '../src/data/sqlSnapshot.ts';
import { localStore, migrate } from '../src/data/local.ts';

test('web snapshots keep committed local profiles across migration and rollback', async () => {
  const Sql = await init();
  const snapshots = [];
  const db = adapt(new Sql.Database(), (s) => snapshots.push(s));
  migrate(db);
  const profile = { id: 'test', display_name: 'Teste', timezone: 'America/Sao_Paulo' };
  localStore(db).save(profile, false, 'dark');
  const count = snapshots.length;
  assert.throws(() =>
    db.withTransactionSync(() => {
      db.runSync('create table transient(value)');
      db.runSync('insert into transient values(?)', 42);
      throw Error('interrupted');
    }),
  );
  assert.equal(snapshots.length, count);
  const restored = adapt(new Sql.Database(snapshots.at(-1)), () => {});
  migrate(restored);
  assert.deepEqual(localStore(restored).read('test').profile, profile);
  assert.throws(() => restored.getAllSync('select * from transient'));
  assert.equal(restored.getFirstSync('pragma foreign_keys').foreign_keys, 1);
});

test('offline handler serves known routes, excludes credentials, RPC and private URLs', async () => {
  const handlers = {};
  const origin = 'https://kynex.example';
  const cache = { match: async (path) => path };
  vm.runInNewContext(
    readFileSync(new URL('../../../scripts/offline.js', import.meta.url), 'utf8'),
    {
      self: {
        addEventListener: (event, handler) => {
          handlers[event] = handler;
        },
      },
      location: { origin },
      URL,
      FILES: ['/', '/icon-192.png'],
      CACHE: 'kynex-test',
      caches: { open: async () => cache },
    },
  );
  const run = (url, method = 'GET', auth = false) => {
    let result;
    handlers.fetch({
      request: { url, mode: 'navigate', method, headers: { has: () => auth } },
      respondWith: (r) => {
        result = r;
      },
    });
    return result;
  };
  for (const path of ['/', '/social', '/conta', '/atividades/', '/personal', '/agenda', '/configuracoes/'])
    assert.equal(await run(origin + path), '/');
  assert.equal(await run(origin + '/icon-192.png'), '/icon-192.png');
  assert.equal(await run(origin + '/social/?aba=Grupos&grupo=qa&area=chat'), '/');
  assert.equal(run(origin + '/social/?aba=Chats&code=private'), undefined);
  assert.equal(run(origin + '/social?code=private'), undefined);
  assert.equal(run(origin + '/social', 'GET', true), undefined);
  assert.equal(run(origin + '/social', 'POST'), undefined);
  assert.equal(run('https://backend.example/rest/v1/rpc/kynex_social', 'POST'), undefined);
  assert.equal(run('https://backend.example/social'), undefined);
});

test('Social registration uses no invitation or workout data, login is distinct from friend code', async (t) => {
  const memory = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => memory.get(k),
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    },
  });
  const restore = { ...process.env };
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
    for (const key of ['EXPO_PUBLIC_SOCIAL_URL', 'EXPO_PUBLIC_SOCIAL_KEY'])
      if (restore[key]) process.env[key] = restore[key];
      else delete process.env[key];
  });
  process.env.EXPO_PUBLIC_SOCIAL_URL = 'https://backend.example';
  process.env.EXPO_PUBLIC_SOCIAL_KEY = 'public-test';
  const { request, forget } = await import('../src/social/client.web.ts');
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.cache, 'no-store');
    assert.equal(url, 'https://backend.example/rest/v1/rpc/kynex_social');
    sent.push(JSON.parse(options.body));
    return Response.json({ me: { name: 'Teste' }, friends: [], messages: [] });
  });
  await request('join', undefined, 'Teste');
  assert.deepEqual(Object.keys(sent[0]).sort(), ['action', 'token', 'value']);
  assert.equal(sent[0].token.length, 64);
  forget();
  assert.equal(await request('state'), null);
  await assert.rejects(request('login', undefined, crypto.randomUUID()));
  await request('login', undefined, sent[0].token);
  assert.equal(sent[1].action, 'state');
  assert.equal(sent[1].value, undefined);
  const { socialOwner } = await import('../src/social/identity.ts');
  socialOwner('other');
  assert.equal(await request('state'), null);
  socialOwner('demo-local');
  await request('delete');
  assert.equal(memory.size, 0);
});

test('invites carry a public UUID only and never accept private login keys', async () => {
  const { invitation } = await import('../src/social/client.web.ts');
  const code = crypto.randomUUID();
  assert.equal(invitation('#convite=' + code), code);
  assert.equal(invitation('#convite=' + 'a'.repeat(64)), '');
  assert.equal(invitation('#convite=' + code + '&token=123'), '');
});

test('installed update waits for all windows and never reloads an active workout or dirty form', async () => {
  const boot = readFileSync(new URL('../public/boot.js', import.meta.url), 'utf8');
  const worker = readFileSync(new URL('../../../scripts/offline.js', import.meta.url), 'utf8');
  assert.doesNotMatch(worker + boot, /skipWaiting|location\.(reload|replace|assign)/);
  assert.match(boot, /registration\.waiting/);
  assert.match(boot, /registration\.update\(/);
  const callbacks = {},
    events = [];
  const reg = { waiting: {}, addEventListener() {}, update: async () => {} };
  vm.runInNewContext(boot, {
    navigator: { serviceWorker: { controller: {}, register: async () => reg } },
    location: { hash: '' },
    addEventListener: (k, v) => (callbacks[k] = v),
    setInterval() {},
    document: {
      addEventListener() {},
      getElementById() {},
      createElement: () => ({ style: {}, setAttribute() {}, append() {} }),
      body: { append: (el) => events.push(el.textContent) },
    },
  });
  await new Promise((r) => setImmediate(r));
  assert.match(events[0], /Salve seus dados/);
});

test('PWA: sessão parcial salva, acende a ofensiva e sobrevive à reabertura SQL.js', async () => {
  const Sql = await init();
  const { repository } = await import('../src/strength/model.ts');
  const { streakStore } = await import('../src/journey/streak.ts');
  const now = Date.now();
  let bytes;
  const db = adapt(new Sql.Database(), (s) => { bytes = s; });
  migrate(db);
  const repo = repository(db, 'qa');
  const w = {
    id: 'qa-session', name: 'QA', started: now-1000, ended: null,
    paused: null, pausedMs: 0, entries: [
      { id: 'a', logs: [{ done: true }] }, { id: 'b', logs: [] },
    ],
  };
  repo.begin(w);
  repo.finish(w, now);
  assert.equal(streakStore(db, 'qa').read(now).count, 1);
  const reopened = adapt(new Sql.Database(bytes), () => {});
  assert.equal(streakStore(reopened, 'qa').read(now).active, true);
  assert.equal(streakStore(reopened, 'qa').read(now).total, 1);
  assert.equal(streakStore(reopened, 'other').read(now).total, 0);
});
