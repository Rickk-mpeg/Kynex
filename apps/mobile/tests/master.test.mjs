import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import { tablesV6 } from '../src/data/migrationV6.ts';
import { wallet } from '../src/journey/wallet.ts';
import { continuity } from '../src/journey/continuity.ts';
import { streakStore } from '../src/journey/streak.ts';
import { ledger } from '../src/journey/rewards.ts';
import { journeyRepository, levelFor } from '../src/journey/model.ts';
import { plans } from '../src/personal/repository.ts';
import { generate, minutes } from '../src/personal/generator.ts';
import { blankProfile } from '../src/personal/profile.ts';
import {
  repository,
  start,
  completeNext,
  editCompletedLog,
  validTemplate,
} from '../src/strength/model.ts';
import { formatSets } from '../src/strength/formatSets.ts';
import { timed, weighted } from '../src/strength/modality.ts';
import { catalog } from '../src/strength/catalog.ts';
import { dayKey } from '../src/journey/dates.ts';
const date = (n) => +new Date(2026, 5, n, 12);
const day = (n) => dayKey(date(n));
const policy = {
  perDay: 50,
  catalog: [
    { id: 'blocker', price: 5 },
    { id: 'title', price: 10 },
  ],
};
function setup() {
  const db = database();
  migrate(db);
  const store = wallet(db, 'a', policy);
  const xp = ledger(db, 'a');
  const calendar = continuity(db, 'a', { automatic: true, changeAfter: 30 });
  let id = 0;
  const r = plans(db, 'a', () => String(++id));
  const close = (until, active) =>
    db.withTransactionSync(() =>
      calendar.close(date(until), new Set(active.map(day)), new Set(), 0),
    );
  function credit() {
    db.runSync("INSERT INTO streak_days(owner,day,source) VALUES('a',?,'w')", day(1));
    store.creditActivity(day(1), 'w', date(1));
    store.creditActivity(day(1), 'w', date(1));
  }
  return { db, xp, store, calendar, r, close, credit };
}
const profile = {
  ...blankProfile(),
  primary: 'Força',
  level: 'Iniciante',
  minutes: 60,
  days: ['Segunda'],
  gear: ['Academia completa'],
};
test('60 minute target, modality filters and blank template guards', () => {
  const t = generate(profile, []).plan.sessions[0].template;
  assert.ok(minutes(t.entries) >= 51 && minutes(t.entries) <= 60);
  assert.ok(validTemplate(t));
  assert.ok(!validTemplate({ ...t, entries: [] }));
  assert.ok(!validTemplate({ ...t, entries: [t.entries[0], t.entries[0]] }));
  const only = generate({ ...profile, modalities: ['Calistenia'] }, []).plan;
  assert.ok(only.sessions[0].template.entries.every((e) => !weighted(e.exercise)));
});
test('standalone timed activity shares history, calendar, XP and first level', () => {
  const { db, xp } = setup();
  localStore(db).save({ id: 'a', display_name: 'Alex', timezone: 'UTC' }, false, 'dark', true);
  assert.equal(levelFor(xp.entries().reduce((s, e) => s + e.amount, 0)).level, 1);
  const repo = repository(db, 'a');
  const exercise = { ...catalog[0], id: 'iso', modality: 'Isometria' };
  assert.ok(timed(exercise) && !weighted(exercise));
  const t = {
    ...generate(profile, []).plan.sessions[0].template,
    standalone: true,
    entries: [{ exercise, sets: '1', rest: '0', protocol: '', method: 'Tradicional' }],
  };
  for (const id of ['one', 'two']) {
    const w = start(id, t, date(1) - 5000);
    repo.begin(w);
    repo.change(id, (x) => completeNext(x, 0, 0, date(1) - 1000, id));
    repo.change(id, (x) => editCompletedLog(x, 0, 0, { seconds: '25' }));
    const result = repo.finish(w, date(1));
    assert.equal(result.templateId, undefined);
    assert.equal(result.standalone, true);
    assert.equal(formatSets(result.entries[0]), '1x25 s');
  }
  assert.equal(repo.read().history.length, 2);
  assert.equal(streakStore(db, 'a').read(date(1)).total, 1);
  assert.equal(
    xp.entries().reduce((s, e) => s + e.amount, 0),
    190,
  );
});
test('weekly renewal is idempotent, preserving omissions', () => {
  const { db, r } = setup();
  r.save({ ...generate(profile, []).plan, active: true }, date(1));
  const j = journeyRepository(db, 'a');
  const original = j.events();
  assert.equal(original.length, 4);
  j.deleteEvent(original.find((e) => e.date === day(8)).id);
  for (let i = 0; i < 2; i++) db.withTransactionSync(() => r.extend(date(8)));
  assert.equal(j.events().length, 4);
  assert.ok(j.events().some((e) => e.date === day(29)));
  assert.ok(!j.events().some((e) => e.date === day(8)));
});
test('v5 balances excluded from allocation, custom notes isolated, v6 reset scoped', () => {
  const { db, xp, store } = setup();
  xp.onboard(date(1));
  for (const table of tablesV6) db.execSync('DROP TABLE ' + table);
  db.execSync('PRAGMA user_version=5');
  migrate(db);
  migrate(db);
  assert.equal(store.balance(), 0);
  assert.equal(xp.entries()[0].amount, 100);
  for (const owner of ['a', 'b'])
    db.runSync("INSERT INTO recovery_notes VALUES(?, 'n', 1,'Evolução','teste',NULL,NULL)", owner);
  localStore(db).clear('a', true);
  assert.deepEqual(
    db.getAllSync('SELECT owner FROM recovery_notes').map((r) => r.owner),
    ['b'],
  );
});
test('wallet rejects replay, insufficient funds, permanent duplicates and reversal of consumed goods', () => {
  const { db, xp, store, credit } = setup();
  assert.throws(() => store.buy('title', 't'));
  xp.onboard(date(1));
  credit();
  assert.equal(store.balance(), 50);
  store.buy('title', 't');
  assert.throws(() => store.buy('title', 't2'));
  store.reverse('t');
  assert.throws(() => store.reverse('t'));
  for (let i = 0; i < 3; i++) store.buy('blocker', 'b' + i, date(1));
  assert.throws(() => store.buy('blocker', 'b4'));
  db.withTransactionSync(() => {
    assert.ok(store.consume(day(2), date(3)));
    assert.ok(!store.consume(day(2), date(3)));
  });
  assert.throws(() => store.reverse('b0'));
  assert.throws(() => store.buy('blocker', 'b0'));
  assert.equal(store.balance(), 35);
  assert.equal(xp.entries()[0].amount, 100);
  assert.equal(wallet(db, 'b', policy).balance(), 0);
});
test('freeze then blocker, protected weekdays and weekends, loss cannot spend more', () => {
  const { calendar, store, xp, close, credit } = setup();
  credit();
  calendar.configure([3], date(1));
  assert.throws(() => calendar.configure([1, 2, 3], date(2)));
  assert.throws(() => calendar.configure([], date(3)));
  xp.onboard(date(1));
  store.buy('blocker', 'b', date(1));
  close(11, [1]);
  close(11, [1]);
  assert.deepEqual(
    calendar.states().map((x) => x.state),
    [
      'activity',
      'freeze',
      'protected',
      'freeze',
      'freeze',
      'protected',
      'protected',
      'blocker',
      'lost',
      'protected',
    ],
  );
  assert.equal(calendar.states()[6].count, 7);
  assert.equal(calendar.states()[9].count, 0);
  assert.equal(store.inventory('blocker'), 0);
});
test('return interrupts freeze, next month renews once, history is immutable', () => {
  const { calendar, close } = setup();
  calendar.configure([], date(1));
  close(6, [1, 3]);
  assert.deepEqual(
    calendar.states().map((x) => x.state),
    ['activity', 'freeze', 'activity', 'lost', 'idle'],
  );
  calendar.configure([2], date(32));
  close(35, [1, 3, 30]);
  assert.equal(calendar.states().filter((x) => x.freezeStart === x.day).length, 2);
  assert.equal(calendar.states()[1].state, 'freeze');
});
test('weekly continuity counts protected dates without false activities', () => {
  const { db, calendar } = setup();
  calendar.configure([2, 3], date(1));
  db.runSync("INSERT INTO streak_days(owner,day,source) VALUES('a',?,'w')", day(1));
  const s = streakStore(db, 'a');
  db.withTransactionSync(() => s.advance(date(3)));
  assert.equal(s.read(date(3)).count, 3);
  assert.equal(s.read(date(3)).total, 1);
  assert.equal(s.read(date(3)).active, false);
});

test('three scheduled active dates skip both a weekend and a protected Monday across months', () => {
  const { calendar, close } = setup();
  calendar.configure([1], date(1));
  close(28, [25]);
  close(31, [25]);
  close(32, [25]);
  close(32, [25]);
  const end = calendar.states().slice(-6);
  assert.deepEqual(
    end.map((d) => d.state),
    ['freeze', 'protected', 'protected', 'protected', 'freeze', 'freeze'],
  );
  assert.equal(end.at(-1).freezeStart, day(26));
  assert.equal(end.at(-1).count, 7);
});
test('closed dates capture a goal reached before a later loss and an ad hoc rest cannot avoid a miss', () => {
  const { db, calendar } = setup();
  calendar.configure([], date(1));
  const s = streakStore(db, 'a');
  s.select(7, date(1));
  for (let n = 1; n <= 5; n++)
    db.runSync("INSERT INTO streak_days(owner,day,source) VALUES('a',?,?)", day(n), 'w' + n);
  journeyRepository(db, 'a').saveEvent(
    { id: 'r8', kind: 'rest', date: day(8), title: 'Descanso' },
    date(8),
  );
  db.withTransactionSync(() => s.advance(date(12)));
  const state = s.read(date(12));
  assert.equal(state.goals[0].completed, day(7));
  assert.equal(state.states.get(day(8)).state, 'freeze');
  assert.equal(state.states.get(day(11)).state, 'lost');
  assert.equal(state.count, 0);
});

test('reject invalid numeric targets without limiting custom methods or high reps', () => {
  const t = generate(profile, []).plan.sessions[0].template;
  const check = (plannedReps) =>
    validTemplate({ ...t, entries: [{ ...t.entries[0], plannedReps }] });
  for (const n of ['0', '-1', '12–8', '-5.5', '999999']) assert.equal(check(n), false);
  for (const n of ['', '12–15', '25', '12 a 15', '3/7']) assert.equal(check(n), true);
});
test('a rule revision takes effect tomorrow after the 30-day cooldown, leaving closed dates intact', () => {
  const { db } = setup();
  const c = continuity(db, 'a');
  c.configure([1], date(1));
  assert.throws(() => c.configure([2], date(30)));
  c.configure([4], date(31));
  const s = streakStore(db, 'a');
  db.withTransactionSync(() => s.advance(date(33)));
  assert.equal(s.read(date(31)).todayRule.days, '[1]');
  assert.equal(s.read(date(32)).todayRule.days, '[4]');
  assert.equal(s.read(date(33)).states.get(day(1)).state, 'protected');
  assert.equal(s.read(date(33)).states.get(day(32)).state, 'protected');
});
test('failure while committing a missed date preserves the blocker and balance', () => {
  const { db, calendar, store, credit, close } = setup();
  calendar.configure([], date(1));
  credit();
  store.buy('blocker', 'p', date(1));
  close(5, [1]);
  db.execSync(
    "CREATE TRIGGER failday BEFORE INSERT ON continuity_days BEGIN SELECT RAISE(ABORT,'simulated'); END;",
  );
  assert.throws(() => close(6, [1]));
  assert.equal(store.inventory('blocker'), 1);
  assert.equal(store.balance(), 45);
  db.execSync('DROP TRIGGER failday');
  close(6, [1]);
  close(6, [1]);
  assert.equal(store.inventory('blocker'), 0);
  assert.equal(store.history().filter((x) => x.kind === 'Uso').length, 1);
});
test('a late purchase never protects a previous day or revives a lost streak', () => {
  const { calendar, store, credit, close } = setup();
  calendar.configure([], date(1));
  credit();
  store.buy('blocker', 'p', date(6));
  close(10, [1]);
  assert.equal(calendar.states()[4].state, 'lost');
  assert.equal(calendar.states().at(-1).count, 0);
  assert.equal(store.inventory('blocker'), 1);
});
test('new account earns store funds only once per completed date, independent of rest and signup', () => {
  const { db, xp } = setup();
  localStore(db).save({ id: 'a', display_name: 'Alex', timezone: 'UTC' }, false, 'dark', true);
  const r = repository(db, 'a'),
    actual = wallet(db, 'a');
  const t = {
    ...generate(profile, []).plan.sessions[0].template,
    standalone: true,
    entries: [{ exercise: catalog[0], sets: '1', rest: '0', protocol: '', method: 'Tradicional' }],
  };
  xp.rest({ kind: 'rest', date: day(1), id: 'rest' }, date(1));
  assert.equal(actual.balance(), 0);
  function train(n, id) {
    const w = start(id, t, date(n) - 2000);
    r.begin(w);
    r.change(id, (x) => completeNext(x, 0, 0, date(n) - 1000, id));
    r.finish(w, date(n));
  }
  train(1, 'first');
  train(1, 'second');
  assert.equal(actual.balance(), 10);
  assert.throws(() => actual.buy('blocker', 'early', date(1)));
  for (let n = 2; n <= 5; n++) train(n, 'w' + n);
  assert.equal(actual.balance(), 50);
  const previous = xp.entries();
  actual.buy('title', 'cosmetic', date(5));
  assert.equal(actual.inventory('title'), 1);
  assert.equal(actual.balance(), 0);
  assert.deepEqual(xp.entries(), previous);
  assert.equal(wallet(db, 'b').inventory('title'), 0);
  actual.reverse('cosmetic', date(5));
  for (let n = 6; n <= 9; n++) train(n, 'w' + n);
  assert.equal(actual.balance(), 90);
  assert.throws(() => actual.buy('blocker', 'too-soon', date(9)));
  train(10, 'tenth');
  assert.equal(actual.balance(), 100);
  const lifetime = xp.entries();
  actual.buy('blocker', 'allowed', date(10));
  assert.equal(actual.balance(), 0);
  assert.equal(actual.inventory('blocker'), 1);
  assert.deepEqual(xp.entries(), lifetime);
  for (let n = 11; n <= 40; n++) train(n, 'w' + n);
  actual.buy('blocker', 'second', date(40));
  actual.buy('blocker', 'third', date(40));
  assert.throws(() => actual.buy('blocker', 'fourth', date(40)));
  assert.equal(actual.inventory('blocker'), 3);
  assert.equal(actual.balance(), 100);
});
