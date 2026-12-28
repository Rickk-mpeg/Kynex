import { test } from 'node:test';
import assert from 'node:assert/strict';
import { permission } from '../src/features/devicePermissions.web.ts';
import { acquire } from '../src/activity/preflight.ts';
import { tracks, timeline } from '../src/activity/repository.ts';
import { ledger } from '../src/journey/rewards.ts';
import { migrate } from '../src/data/local.ts';
import database from './database.cjs';

test('permissões web sem solicitação automática, negação, revogação e navegador sem suporte', async () => {
  let requests = 0;
  let state = 'prompt';
  const browser = {
    isSecureContext: true,
    navigator: {
      permissions: { query: async () => ({ state }) },
      geolocation: {
        watchPosition: () => assert.fail(),
        getCurrentPosition: (ok, fail) => {
          requests++;
          fail({ code: 1 });
        },
      },
    },
  };
  assert.equal(await permission('location', false, browser), 'prompt');
  assert.equal(requests, 0);
  assert.equal(await permission('location', true, browser), 'denied');
  assert.equal(requests, 1);
  state = 'granted';
  assert.equal(await permission('location', false, browser), 'granted');
  state = 'denied';
  assert.equal(await permission('location', false, browser), 'denied');
  delete browser.navigator.permissions;
  assert.equal(await permission('location', false, browser), 'unknown');
  browser.isSecureContext = false;
  assert.equal(await permission('location', true, browser), 'unsupported');
  assert.equal(requests, 1);
});

test('iOS precisa de Tela de Início e ação explícita para notificações', async () => {
  let requests = 0;
  const browser = {
    isSecureContext: true,
    navigator: { userAgent: 'iPhone', standalone: false, serviceWorker: {} },
    ServiceWorkerRegistration: { prototype: { showNotification() {} } },
    Notification: {
      permission: 'default',
      requestPermission() {
        requests++;
        return Promise.resolve('denied');
      },
    },
  };
  assert.equal(await permission('notifications', true, browser), 'install');
  browser.navigator.standalone = true;
  assert.equal(await permission('notifications', false, browser), 'prompt');
  assert.equal(requests, 0);
  assert.equal(await permission('notifications', true, browser), 'denied');
  assert.equal(requests, 1);
  delete browser.Notification;
  assert.equal(await permission('notifications', true, browser), 'unsupported');
});

test('GPS só começa com posição atual e precisa e para ao perder permissão', async () => {
  const flags = [], errors = [];
  let emit, fail, stops = 0;
  const cancel = acquire(async (fix, error) => {
    emit = fix;
    fail = error;
    return () => stops++;
  }, (_, initial) => flags.push(initial), () => {}, (msg) => errors.push(msg));
  await Promise.resolve();
  const p = { lat: 0, lon: 0, alt: null, at: Date.now(), accuracy: 4 };
  emit({ ...p, at: 0 });
  emit({ ...p, accuracy: 100 });
  emit({ ...p, lat: NaN });
  assert.deepEqual(flags, []);
  emit(p);
  emit(p);
  assert.deepEqual(flags, [true, false]);
  fail('Permissão revogada.');
  emit(p);
  cancel();
  assert.equal(stops, 1);
  assert.deepEqual(flags, [true, false]);
  assert.deepEqual(errors, ['Permissão revogada.']);
});

test('GPS trata timeout, falha inicial e cancelamento antes da assinatura', async () => {
  let stops = 0;
  const watch = async () => () => stops++;
  const timeout = await new Promise((resolve) => acquire(watch, assert.fail, () => {}, resolve, 5));
  assert.match(timeout, /esgotado/);
  assert.equal(stops, 1);
  const failed = await new Promise((resolve) =>
    acquire(async () => { throw Error('Indisponível'); }, assert.fail, () => {}, resolve),
  );
  assert.equal(failed, 'Indisponível');
  const cancel = acquire(watch, assert.fail, () => {}, assert.fail);
  cancel();
  await Promise.resolve();
  assert.equal(stops, 2);
});

test('registro manual isolado, sem pontos de GPS, crédito ou sobrescrita', () => {
  const db = database();
  migrate(db);
  const a = tracks(db, 'a');
  const at = Date.now();
  a.manual('x', 'Corrida', at, '20', '2,5');
  a.manual('y', 'Caminhada', at, '15', '');
  assert.throws(() => a.manual('x', 'Corrida', at, '15', '3'));
  assert.throws(() => a.manual('z', 'Pedal', at, '0', '1'));
  assert.throws(() => a.manual('z', 'Pedal', at, '1', '-1'));
  assert.equal(a.current(), undefined);
  assert.equal(a.history().length, 2);
  assert.equal(a.history().at(-1).meters, 2500);
  assert.ok(timeline('a', [], a.history()).every((t) => t.source === 'manual' && !t.valid));
  assert.deepEqual(a.route('x'), []);
  assert.deepEqual(ledger(db, 'a').entries(), []);
  assert.deepEqual(tracks(db, 'b').history(), []);
});
