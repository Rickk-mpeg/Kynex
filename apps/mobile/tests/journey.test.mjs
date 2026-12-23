import test from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import {
  derivedXp,
  streak,
  dayKey,
  levelFor,
  weeklyDates,
  journeyRepository,
} from '../src/journey/model.ts';
const d = (n) => new Date(2026, 11, n, 12);
const w = (n) => ({ id: String(n), ended: +d(n), entries: [{ logs: [{ done: true }] }] });
const event = (n, kind = 'workout') => ({ id: String(n) + kind, date: dayKey(d(n)), kind });
test('dias livres preservam, sem inflar a sequência', () => {
  assert.equal(streak([], [], d(21)), 0);
  assert.equal(streak([w(18)], [event(19), event(21)], d(21)), 1);
  assert.equal(streak([w(18)], [event(21)], d(22)), 0);
  for (const kind of ['rest', 'protected'])
    assert.equal(streak([w(18), w(22)], [event(21), event(21, kind)], d(23)), 2);
});
test('limite diário, duplicatas, níveis e semana local', () => {
  const xp = derivedXp([w(1), w(1), { ...w(1), id: 'other' }, w(2), { ended: null }], []);
  assert.equal(xp.total, 80);
  assert.equal(levelFor(100).level, 2);
  assert.equal(levelFor(250).level, 3);
  assert.equal(dayKey(weeklyDates(d(20))[0]), '2026-12-14');
});
test('migração de v2, isolamento e limpeza das fotos e agenda', () => {
  const db = database();
  migrate(db);
  db.execSync('DROP TABLE journey_records; PRAGMA user_version=2');
  migrate(db);
  const a = journeyRepository(db, 'a'),
    b = journeyRepository(db, 'b');
  a.saveEvent(event(21));
  a.setPhoto('id', 'local');
  b.setPhoto('id', 'outra');
  assert.equal(a.events().length, 1);
  assert.equal(b.events().length, 0);
  assert.equal(a.photo('id'), 'local');
  localStore(db).clear('a', true);
  assert.equal(a.events().length, 0);
  assert.equal(a.photo('id'), undefined);
  assert.equal(b.photo('id'), 'outra');
});
