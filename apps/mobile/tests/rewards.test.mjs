import assert from 'node:assert/strict';
import { test } from 'node:test';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import { dayKey, sessionDay } from '../src/journey/dates.ts';
import { ledger } from '../src/journey/rewards.ts';
import { derivedXp, journeyRepository, streak } from '../src/journey/model.ts';
import { repository, start, completeNext } from '../src/strength/model.ts';
import { catalog } from '../src/strength/catalog.ts';
const time = (d) => +new Date(2026, 11, d, 12);
const event = (d, kind = 'workout') => ({
  id: kind + d,
  date: dayKey(time(d)),
  title: 'Teste',
  kind,
});
const plan = {
  id: 'p',
  revision: 1,
  name: 'A',
  entries: [{ exercise: catalog[0], method: 'Tradicional', sets: '2', rest: '', protocol: '' }],
};
function setup() {
  const db = database();
  migrate(db);
  const store = repository(db, 'a'),
    xp = ledger(db, 'a'),
    agenda = journeyRepository(db, 'a');
  function save(id, day, minimum = '1') {
    const w = start(id, { ...plan, entries: [{ ...plan.entries[0], minimum }] }, time(day) - 2000);
    store.begin(w);
    store.change(id, (s) => completeNext(s, 0, 0, time(day) - 1000, id + 's'));
    return store.finish(w, time(day));
  }
  const total = () => derivedXp(store.read().history, xp.entries()).total;
  return { db, store, xp, agenda, save, total };
}
test('migração de v3 realista protege XP diário, tema, fotos, fichas, rascunho e histórico', () => {
  const { db, store, agenda, total, save } = setup();
  store.save(plan);
  store.begin(start('live', plan, time(20)));
  const profile = localStore(db);
  profile.theme('a', 'dark');
  agenda.setPhoto('old', 'foto');
  agenda.saveEvent(event(20), time(20));
  db.execSync(
    'ALTER TABLE device_preferences DROP COLUMN body; DROP TABLE exercise_muscles; DROP TABLE xp_transactions; PRAGMA user_version=3',
  );
  for (const id of ['old', 'sameDay']) {
    const w = completeNext(start(id, plan, time(19)), 0, 0, time(19) + 1000, 's');
    db.runSync(
      "INSERT INTO strength_records VALUES ('a','history',?,1,?)",
      id,
      JSON.stringify({ ...w, ended: time(19) + 2000 }),
    );
  }
  db.runSync(
    "INSERT INTO journey_records VALUES ('a','xp','bonus',?)",
    JSON.stringify({ id: 'bonus', reason: 'Legado', amount: 7, at: time(18) }),
  );
  migrate(db);
  migrate(db);
  assert.equal(db.getFirstSync('PRAGMA user_version').user_version, 5);
  assert.equal(total(), 47);
  assert.equal(profile.read('a').theme, 'dark');
  assert.equal(agenda.photo('old'), 'foto');
  assert.equal(agenda.events().length, 1);
  assert.equal(store.active().id, 'live');
  assert.equal(store.read().history.length, 2);
  assert.equal(store.read().templates.length, 1);
  store.discard('live');
  save('new', 21);
  assert.equal(total(), 87);
});
test('carga opcional, sessão parcial, dia, primeiro treino, revisões e descanso têm chaves únicas', () => {
  const { save, xp, agenda, total, db, store } = setup();
  xp.onboard(time(21));
  xp.onboard(time(21));
  const partial = save('x', 21, '2');
  assert.equal(total(), 100);
  assert.equal(streak([partial], [], new Date(time(21))), 0);
  const valid = save('valid', 21);
  xp.finish(valid);
  save('again', 21);
  assert.equal(total(), 190);
  for (let i = 0; i < 2; i++) {
    xp.review('valid', time(21));
    xp.reviewWeek(time(21));
    agenda.saveEvent(event(21, 'rest'), time(21));
  }
  assert.equal(total(), 220);
  assert.equal(agenda.events().length, 1);
  xp.review('valid', time(22));
  assert.equal(total(), 220);
  assert.equal(store.read().history.length, 3);
  assert.equal(ledger(db, 'b').entries().length, 0);
  localStore(db).clear('a', true);
  assert.equal(total(), 0);
});
test('semana respeitada exige plano e não duplica ao reabrir ou alterar o calendário', () => {
  const { agenda, xp, total, save } = setup();
  agenda.saveEvent(event(21), time(20));
  agenda.saveEvent(event(22, 'rest'), time(20));
  save('a', 21);
  xp.reconcile(time(22));
  assert.equal(total(), 130);
  xp.reconcile(time(28));
  xp.reconcile(time(28));
  assert.equal(total(), 230);
  agenda.deleteEvent('rest22');
  xp.reconcile(time(29));
  assert.equal(total(), 230);
});
test('escudo isolado, falta de treino e registro retroativo não rendem semana cumprida', () => {
  const { agenda, xp, total } = setup();
  agenda.saveEvent(event(21), time(20));
  agenda.saveEvent(event(22, 'rest'), time(22));
  agenda.saveEvent(event(14, 'protected'), time(13));
  agenda.saveEvent(event(15, 'rest'), time(22));
  xp.reconcile(time(28));
  assert.equal(total(), 40);
  agenda.deleteEvent('workout21');
  xp.reconcile(time(29));
  assert.equal(total(), 40);
});
test('falha no XP reverte o encerramento e preserva a sessão recuperável', () => {
  const { db, store, total, save } = setup();
  db.execSync(
    "CREATE TRIGGER fail BEFORE INSERT ON xp_transactions BEGIN SELECT RAISE(ABORT,'stop'); END",
  );
  assert.throws(() => save('x', 21));
  assert.equal(total(), 0);
  assert.equal(store.active().id, 'x');
  assert.equal(store.read().history.length, 0);
  db.execSync('DROP TRIGGER fail');
  const w = store.finish(store.active(), time(22));
  assert.equal(sessionDay(w), dayKey(time(22)));
  assert.equal(total(), 90);
});
test('preferências não interferem no XP e ficam isoladas por conta', () => {
  const { db, total } = setup();
  const store = localStore(db);
  store.body('a', 'female');
  store.theme('a', 'dark');
  store.body('b', 'male');
  assert.equal(store.read('a').body, 'female');
  assert.equal(store.read('b').body, 'male');
  assert.equal(total(), 0);
  assert.throws(() => store.body('a', 'invalid'));
  assert.equal(store.read('a').body, 'female');
});
