import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate } from '../src/data/local.ts';
import { continuity } from '../src/journey/continuity.ts';
import { streakStore } from '../src/journey/streak.ts';
import { calendarRows, dayStatus, longest } from '../src/journey/streakCalendar.ts';
import { dayKey } from '../src/journey/dates.ts';

const at = n => +new Date(2026, 5, n, 12);
const day = n => dayKey(at(n));
function setup() {
  const db = database();
  migrate(db);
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
