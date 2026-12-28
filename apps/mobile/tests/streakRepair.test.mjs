import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate } from '../src/data/local.ts';
import { continuity } from '../src/journey/continuity.ts';
import { dayKey } from '../src/journey/dates.ts';
import { ledger } from '../src/journey/rewards.ts';
import { streakStore } from '../src/journey/streak.ts';
import { wallet } from '../src/journey/wallet.ts';

const at = (n) => +new Date(2026, 5, n, 12);
const day = (n) => dayKey(at(n));
function setup() {
  const db = database();
  migrate(db);
  const store = streakStore(db, 'alice');
  const advance = (n) => db.withTransactionSync(() => store.advance(at(n)));
  function insert(id, n, override = {}) {
    const w = {
      id, started: at(n) - 70000, ended: at(n), localDate: day(n),
      entries: [{ logs: [{ done: true }] }], ...override,
    };
    db.runSync(
      "INSERT INTO strength_records VALUES('alice','history',?,1,?)",
      id, JSON.stringify(w),
    );
  }
  return { db, advance, store, insert };
}

test('0.4: história válida sem índice diário reaparece sem novos créditos, mesmo após troca de conta', () => {
  const { db, advance, store, insert } = setup();
  insert('partial', 1, { entries: [{ logs: [{ done: true }], minimum: '2' }] });
  insert('late', 2, { started: at(1), localDate: day(2), zone: 'America/Sao_Paulo' });
  insert('same', 2);
  insert('future', 3);
  advance(2);
  advance(2);
  assert.deepEqual([...store.read(at(2)).done], [day(2)]);
  assert.equal(store.read(at(2)).active, true);
  assert.equal(store.celebrate('late', at(2)), false);
  assert.equal(wallet(db, 'alice').balance(), 0);
  assert.equal(ledger(db, 'alice').entries().length, 0);
  db.withTransactionSync(() => streakStore(db, 'bob').advance(at(2)));
  assert.equal(streakStore(db, 'bob').read(at(2)).total, 0);
  assert.equal(streakStore(db, 'alice').read(at(2)).count, 1);
});

test('0.5: o resumo de GPS usa a data original sem exigir a rota privada', () => {
  const { db, advance, store } = setup();
  for (const n of [1, 2, 3]) {
    const t = {
      id: 'run' + n, sport: 'Corrida', status: 'review', valid: true,
      started: at(n) - 70000, ended: at(n), elapsed: n === 2 ? 1000 : 60000,
      meters: 60, pointCount: n === 3 ? 0 : 2,
    };
    db.runSync("INSERT INTO tracks VALUES('alice',?,?,?,'[]')", t.id, day(n), JSON.stringify(t));
  }
  advance(3);
  assert.deepEqual([...store.read(at(3)).done], [day(1)]);
  assert.equal(store.read(at(3)).active, false);
});

test('atividade recebida após fechamento corrige a sequência e preserva o descanso', () => {
  const { db, advance, store, insert } = setup();
  continuity(db, 'alice').configure([2], at(1));
  advance(3);
  assert.equal(store.read(at(3)).count, 0);
  insert('late', 1);
  advance(3);
  const state = store.read(at(3));
  assert.equal(state.count, 2);
  assert.equal(state.total, 1);
  assert.equal(state.states.get(day(1)).state, 'activity');
  assert.equal(state.states.get(day(2)).state, 'protected');
  assert.equal(state.active, false);
  advance(3);
  assert.deepEqual(store.read(at(3)).states, state.states);
});

test('chave diária sincronizada depois de uma falta é reconciliada sem reproduzir prêmios', () => {
  const { db, advance, store } = setup();
  continuity(db, 'alice').configure([], at(1));
  advance(4);
  db.runSync("INSERT INTO streak_days VALUES('alice',?,'synced','UTC',1)", day(2));
  advance(4);
  const state = store.read(at(4));
  assert.equal(state.count, 2);
  assert.equal(state.states.get(day(3)).state, 'freeze');
  assert.equal(wallet(db, 'alice').balance(), 0);
  assert.equal(ledger(db, 'alice').entries().length, 0);
});

test('falha ao reparar a projeção reverte somente a transação de reparo', () => {
  const { db, advance, store, insert } = setup();
  continuity(db, 'alice').configure([], at(1));
  advance(2);
  insert('late', 1);
  db.execSync("CREATE TRIGGER interrupted BEFORE UPDATE ON continuity_days BEGIN SELECT RAISE(ABORT,'full'); END");
  assert.throws(() => advance(2));
  assert.equal(store.read(at(2)).total, 0);
  db.execSync('DROP TRIGGER interrupted');
  advance(2);
  assert.equal(store.read(at(2)).count, 1);
});

test('hotfix: um exercício válido de ficha parcial e histórico legado sem localDate', () => {
  const { db, advance, store, insert } = setup();
  insert('legacy', 1, { localDate: undefined, zone: 'America/Sao_Paulo' });
  insert('partial-valid', 2, { entries: [{ logs: [{ done: true }] }, { logs: [] }] });
  insert('no-confirmed', 3, { entries: [{ logs: [{ done: false }] }] });
  db.runSync("INSERT INTO strength_records VALUES('alice','history','bad',1,'broken')");
  advance(3);
  assert.deepEqual([...store.read(at(3)).done].sort(), [day(1), day(2)]);
  assert.equal(store.read(at(3)).total, 2);
  assert.equal(wallet(db, 'alice').balance(), 0);
  assert.equal(ledger(db, 'alice').entries().length, 0);
  advance(3);
  assert.equal(store.read(at(3)).total, 2);
});
