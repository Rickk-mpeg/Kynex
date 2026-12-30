import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import { backup, restoreBackup, configure, prepareCloud, synchronize } from "../src/data/cloud.ts";
import { continuity } from '../src/journey/continuity.ts';
import { streakStore } from '../src/journey/streak.ts';
import { calendarRows, dayStatus, longest } from '../src/journey/streakCalendar.ts';
import { dayKey } from '../src/journey/dates.ts';

const at = n => +new Date(2026, 5, n, 12);
const day = n => dayKey(at(n));
function setup() {
  const db = database();
  migrate(db);
  localStore(db).save({id:'a',display_name:'A',timezone:'UTC'},false);
  const store = streakStore(db, 'a');
  function add(n, id = String(n)) {
    db.withTransactionSync(() => store.reward(id, day(n), at(n), 'UTC'));
  }
  return { db, store, add };
}

test('calendário civil acompanha virada do ano, mês com seis semanas e fevereiro bissexto', () => {
  assert.deepEqual(calendarRows('2027-01-01')[0], [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
  const rows = calendarRows('2026-04-30', -1);
  assert.equal(rows.length, 6);
  assert.equal(new Set(rows.flat()).size, 42);
  assert.equal(calendarRows('2024-03-31', -1).flat().filter(d => d.startsWith('2024-02')).length, 29);
  assert.equal(calendarRows('2021-02-01', 0).length, 4);
});

test('recorde legado preserva a pausa e o fim de semana sem somar dias inativos', () => {
  const { db, store, add } = setup();
  for (const n of [4, 5, 8, 10]) add(n);
  const legacy = store.read(at(10));
  assert.equal(legacy.count, 1);
  assert.equal(longest(legacy), 3);
  assert.equal(dayStatus(legacy, day(6)), 'rest');
  assert.equal(dayStatus(legacy, day(8)), 'activity');
  const recovered = store.read(at(10), [{ date: day(9), kind: 'protected', id: 'pause' }]);
  assert.equal(dayStatus(recovered, day(9)), 'protected');
  assert.equal(longest(recovered), 4);
  continuity(db, 'a').configure([], at(11));
  db.withTransactionSync(() => store.advance(at(11)));
  assert.equal(longest(store.read(at(11))), 3);
  assert.equal(longest(streakStore(db, 'b').read(at(11))), 0);
});

test('recorde mensal usa os fechamentos reais e distingue descanso, proteção, interrupção e hoje', () => {
  const { db, store, add } = setup();
  continuity(db, 'a').configure([2], at(1));
  add(1);
  assert.equal(dayStatus(store.read(at(2)), day(2)), 'rest');
  assert.equal(store.read(at(2)).active, false);
  assert.equal(store.celebrate('1', at(2)), false);
  db.withTransactionSync(() => store.advance(at(10)));
  const daily = store.read(at(10));
  assert.equal(dayStatus(daily, day(2)), 'rest');
  assert.equal(dayStatus(daily, day(3)), 'freeze');
  assert.equal(dayStatus(daily, day(8)), 'lost');
  assert.equal(dayStatus(daily, day(10)), 'pending');
  assert.equal(dayStatus(daily, day(11)), 'future');
  assert.equal(longest(daily), 7);
  assert.equal(daily.count, 0);
  assert.equal(daily.total, 1);
});

test('uma única confirmação local por transição e por conta, mesmo após reabrir', () => {
  const { db, store, add } = setup();
  add(1, 'gps');
  add(1, 'musculacao');
  assert.equal(store.celebrate('musculacao', at(1)), false);
  assert.equal(store.celebrate('gps', at(1)), true);
  assert.equal(streakStore(db, 'a').celebrate('gps', at(1)), false);
  assert.equal(streakStore(db, 'b').celebrate('gps', at(1)), false);
  add(2, 'segunda');
  assert.equal(store.celebrate('segunda', at(2)), true);
  assert.equal(store.read(at(2)).total, 2);
});

test('desativar gamificação preserva histórico e proteção, isola o titular e não repete celebração', () => {
  const { db, store, add } = setup();
  assert.equal(store.gamificationEnabled(), true);
  continuity(db, 'a').configure([2], at(1));
  add(1, 'a1');
  store.setGamification(false);
  const reopened = streakStore(db, 'a');
  assert.equal(reopened.gamificationEnabled(), false);
  assert.equal(streakStore(db, 'b').gamificationEnabled(), true);
  assert.equal(reopened.read(at(1)).count, 1);
  assert.equal(reopened.celebrate('a1', at(1)), false);
  assert.equal(dayStatus(reopened.read(at(2)), day(2)), 'rest');
  reopened.setGamification(true);
  assert.equal(store.gamificationEnabled(), true);
  assert.equal(store.celebrate('a1', at(1)), false);
  add(3, 'a3');
  assert.equal(store.celebrate('a3', at(3)), true);
  assert.equal(store.read(at(3)).total, 2);
});

test('preferência de gamificação via backup e sincronização privada mantém escopo do titular', async () => {
  const { db, store, add } = setup();
  prepareCloud(db);
  configure(db, 'a', { enabled: true, photos: false, routes: false });
  store.setGamification(false);
  add(1);
  const snapshot = backup(db, 'a');
  const other = setup();
  prepareCloud(other.db);
  restoreBackup(other.db, 'a', snapshot);
  assert.equal(other.store.gamificationEnabled(), false);
  assert.equal(other.store.read(at(1)).total, 1);
  assert.equal(streakStore(other.db, 'b').gamificationEnabled(), true);
  const rows = [];
  const api = {
    auth: { getUser: async () => ({ data: { user: { id: 'a' } } }) },
    rpc: async (_, { changes, after_rev }) => {
      const accepted = changes.map(c => ({ kind: c.kind, key: c.key, body: c.body, rev: rows.length + 1 + changes.indexOf(c) }));
      rows.push(...accepted);
      return { data: { owner: 'a', accepted, conflicts: [], page: rows.filter(row => row.rev > after_rev) } };
    },
  };
  await synchronize(db, 'a', api);
  const clean = setup();
  prepareCloud(clean.db);
  configure(clean.db, 'a', { enabled: true, photos: false, routes: false });
  await synchronize(clean.db, 'a', api);
  assert.equal(clean.store.gamificationEnabled(), false);
  assert.equal(streakStore(clean.db, 'b').gamificationEnabled(), true);
});
