import { collectPhotos } from '../src/photos/cleanup.ts';
import { layout } from '../src/ui/layout.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { localStore, migrate } from '../src/data/local.ts';
import { ownerTables } from '../src/data/migrationV5.ts';
import { formatSets, totalReps } from '../src/strength/formatSets.ts';
import {
  repository,
  start,
  seconds,
  completeNext,
  pause,
  clearRest,
} from '../src/strength/model.ts';
import { control, remaining } from '../src/strength/restTimer.ts';
import { streakStore } from '../src/journey/streak.ts';
import { dayKey, shiftDay } from '../src/journey/dates.ts';
import { targets, goalProgress } from '../src/journey/streakGoals.ts';
import { flameColor } from '../src/journey/flameColors.ts';
import { ledger, validActivity } from '../src/journey/rewards.ts';
import { journeyRepository } from '../src/journey/model.ts';
import { photos } from '../src/photos/repository.ts';
import { catalog } from '../src/strength/catalog.ts';

const log = (reps = '', load = '', done = true) => ({ reps, load, done });
const repeat = (n, ...values) => Array.from({ length: n }, () => log(...values));
for (const [logs, expected] of [
  [repeat(3, '12'), '3x12'],
  [repeat(3, '12', '12'), '3x12 · 12 kg'],
  [repeat(4, '', '6'), '4 séries · 6 kg'],
  [repeat(4), '4 séries'],
  [[], 'Sem séries'],
  [[log('12'), log('10'), log('8')], '1x12 · 1x10 · 1x8'],
  [[log('10', '1,50'), log('10', '1.5'), log('2', '', false)], '2x10 · 1,5 kg'],
  [[log('12'), log('', '2'), log()], '1x12 · 1 série · 2 kg · 1 série'],
  [[null, {}, log('-2', 'bad'), log('0', 'NaN')], '2 séries'],
  [undefined, 'Sem séries'],
])
  test('format ' + expected, () => assert.equal(formatSets({ logs }), expected));
test('general load and variable recorded loads remain distinct', () => {
  assert.equal(formatSets({ logs: repeat(4), loadRecord: { value: '6' } }), '4 séries · 6 kg');
  assert.equal(
    formatSets({ logs: [log('', '0'), log('', '3')], loadRecord: { value: '6' } }),
    '1 série · 0 kg · 1 série · 3 kg',
  );
});
const entry = { exercise: catalog[0], sets: '3', rest: '', method: 'Tradicional', protocol: '' };
const template = { name: 'A', id: 'p', revision: 1, entries: [entry] };
function setup() {
  const db = database();
  migrate(db);
  return { db, repo: repository(db, 'a'), s: streakStore(db, 'a'), j: journeyRepository(db, 'a') };
}
test('rest: default, explicit disable, pause, resume, adjustment and restart', () => {
  const { repo, db } = setup();
  repo.begin(start('s', template, 0));
  const w = repo.change('s', (w) => completeNext(w, 0, 0, 1000, 'a'));
  assert.equal(seconds(w, 1000).rest, 60);
  const freeze = repo.change('s', (w) => control(w, 'pause', 10500, 'b'));
  assert.equal(freeze.restAlert, undefined);
  assert.equal(remaining(repository(db, 'a').active(), 500000), 50500);
  const longer = control(freeze, '+', 500000, 'c');
  assert.equal(remaining(longer, 600000), 65500);
  const resumed = control(longer, 'resume', 700000, 'd');
  assert.equal(remaining(resumed, 700500), 65000);
  const shorter = control(resumed, '-', 700500, 'e');
  assert.equal(remaining(shorter, 700500), 50000);
  assert.equal(remaining(shorter, 750500), 0);
  assert.equal(remaining(pause(pause(shorter, 701000), 702000), 702000), 0);
  const skipped = control(w, 'skip', 2000, 'f');
  assert.equal(control(skipped, 'start', 3000, 'g').restUntil, 63000);
  const disabled = completeNext(
    start('x', { ...template, entries: [{ ...entry, rest: '0' }] }, 0),
    0,
    0,
    1000,
    'h',
  );
  assert.equal(disabled.restAlert, undefined);
  assert.equal(control(disabled, 'start', 2000, 'i').restUntil, 62000);
});
const time = (n) => +new Date(2026, 11, n, 12);
const workout = (n) => ({
  ...clearRest(completeNext(start('s' + n, template, time(n) - 2000), 0, 0, time(n) - 1000, 'r')),
  ended: time(n),
  localDate: dayKey(time(n)),
});
test('goal fixtures and clamped percentages', () => {
  assert.deepEqual(targets(1), [7, 14, 21]);
  assert.deepEqual(targets(7, 7), [14, 30, 60]);
  assert.deepEqual(targets(30, 7, 30), [60, 90, 120]);
  assert.deepEqual(targets(14, 14), [21, 30, 60]);
  assert.deepEqual(targets(21, 21), [28, 30, 60]);
  for (let i = 0; i < 1300; i++) {
    const a = targets(i, 90);
    assert.equal(a.length, 3);
    assert.deepEqual(
      a,
      [...new Set(a)].sort((a, b) => a - b),
    );
    assert.ok(a.every((n) => n > i && n > 90));
  }
  assert.deepEqual(goalProgress(5, 7), { percent: 71, left: 2 });
  assert.equal(goalProgress(-1, 7).percent, 0);
  assert.equal(goalProgress(99, 7).percent, 100);
});
test('first completion, milestone selection and concurrent attempts', () => {
  const { s, db } = setup();
  assert.equal(s.read(time(1)).active, false);
  assert.equal(s.register(workout(1)), true);
  assert.equal(s.register({ ...workout(1), id: 'another' }), false);
  assert.equal(s.celebrate('s1', time(1)), true);
  assert.equal(streakStore(db, 'a').celebrate('s1', time(1)), false);
  s.select(7, time(1));
  assert.throws(() => s.select(7, time(1)));
  for (let i = 2; i <= 7; i++) s.register(workout(i));
  assert.deepEqual(s.read(time(7)).options, [14, 30, 60]);
  s.select(60, time(7));
  for (let i = 8; i <= 30; i++) s.register(workout(i));
  assert.deepEqual(s.read(time(30)).options, [60, 90, 120]);
  s.select(90, time(30));
  s.register(workout(30));
  const now = streakStore(db, 'a').read(time(31));
  assert.equal(now.active, false);
  assert.equal(now.count, 30);
  assert.equal(now.total, 30);
  assert.equal(now.target, 90);
  assert.equal(now.milestones.length, 1);
  assert.deepEqual(now.options, []);
});
test('partial history earns daily streak but not full workout XP', () => {
  const { repo, s, j } = setup();
  const w = start('p', { ...template, entries: [entry, entry] }, time(1) - 2000);
  repo.begin(w);
  repo.change('p', (w) => completeNext(w, 0, 0, time(1) - 1000, 'a'));
  const partial = repo.finish(w, time(1));
  assert.equal(validActivity(partial), false);
  assert.equal(s.read(time(1)).count, 1);
  assert.equal(s.read(time(1)).active, true);
  assert.equal(s.register(partial), false);
  assert.equal(s.read(time(1)).total, 1);
  assert.deepEqual(j.xp(), []);
  assert.equal(partial.entries[0].closedAt, time(1));
  assert.equal(partial.entries[1].closed, false);
});
test('freezes bridge one missed day without XP or repeat spending', () => {
  const { s, j, db } = setup();
  s.register(workout(1));
  s.register(workout(3));
  assert.equal(s.read(time(3)).count, 1);
  assert.equal(s.read(time(3)).total, 2);
  assert.ok(s.protect(dayKey(time(2)), time(3)));
  assert.equal(s.read(time(3)).count, 2);
  assert.equal(s.protect(dayKey(time(2)), time(3)), false);
  assert.equal(s.protect(dayKey(time(3)), time(3)), false);
  assert.equal(s.read(time(3)).freezes, 1);
  assert.equal(j.xp().length, 0);
  j.saveEvent({ id: 'rest', kind: 'rest', title: 'R', date: dayKey(time(4)) }, time(4));
  assert.equal(s.protect(dayKey(time(4)), time(5)), false);
  const xp = ledger(db, 'a');
  xp.reviewWeek(time(4));
  xp.reviewWeek(time(4));
  assert.equal(s.read(time(5)).freezes, 2);
  assert.equal(s.read(time(7)).count, 2);
  assert.ok(s.protect(dayKey(time(7)), time(8)));
  assert.ok(s.protect(dayKey(time(8)), time(9)));
  assert.equal(s.protect(dayKey(time(9)), time(10)), false);
});
test('local midnight, timezone change and DST preserve recorded dates', () => {
  const old = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    assert.equal(shiftDay('2026-03-08', 1), '2026-03-09');
    assert.equal(shiftDay('2026-11-01', 1), '2026-11-02');
    const { s, repo } = setup(),
      t = +new Date('2026-12-22T04:59:59Z');
    const w = start('w', template, t - 3000);
    repo.begin(w);
    repo.change(w.id, (v) => completeNext(v, 0, 0, t - 1000, 'a'));
    repo.finish(w, t);
    assert.ok(s.read(t).active);
    assert.equal(s.read(t + 1000).active, false);
    process.env.TZ = 'Asia/Tokyo';
    assert.equal(repo.read().history[0].localDate, '2026-12-21');
    assert.equal(s.read(t).active, false);
  } finally {
    if (old) process.env.TZ = old;
    else delete process.env.TZ;
  }
});
for (const [day, expected] of [
  [0, '#FFE451'],
  [1, '#FFE451'],
  [30, '#FFE451'],
  [31, '#FF4141'],
  [60, '#FF4141'],
  [61, '#FD4246'],
  [99, '#B155FA'],
  [100, '#AF56FF'],
  [101, '#AF56FF'],
  [149, '#AF56FF'],
  [150, '#B35CF2'],
  [200, '#B861E5'],
  [500, '#D38298'],
  [1000, '#FFBA18'],
  [1001, '#FFBA18'],
])
  test('flame day ' + day, () => assert.equal(flameColor(day), expected));
test('v4 upgrade preserves live rest, legacy photo, history, preferences and XP', () => {
  const { db, repo, j, s } = setup();
  j.setPhoto('old', 'data:image/jpeg;base64,test');
  localStore(db).theme('a', 'dark');
  repo.begin(workout(1));
  repo.finish(workout(1), time(1));
  const before = j.xp();
  const live = completeNext(start('old', template, 0), 0, 0, 1000, 'a');
  delete live.timer;
  repo.begin(live);
  for (const table of ownerTables) db.execSync('DROP TABLE ' + table);
  db.execSync('PRAGMA user_version=4');
  migrate(db);
  migrate(db);
  assert.deepEqual(j.xp(), before);
  assert.equal(repo.active().timer.durationMs, 60000);
  assert.equal(repo.active().restUntil, 61000);
  assert.equal(s.read(time(1)).total, 1);
  assert.equal(s.celebrate('s1', time(1)), false);
  assert.equal(photos(db, 'a').uri('old'), 'data:image/jpeg;base64,test');
  assert.equal(localStore(db).read('a').theme, 'dark');
});
test('v5 rollback leaves legacy data intact when conversion fails', () => {
  const { db } = setup();
  for (const table of ownerTables) db.execSync('DROP TABLE ' + table);
  db.execSync(
    "PRAGMA user_version=4; INSERT INTO strength_records VALUES ('a','history','x',1,'invalid')",
  );
  assert.throws(() => migrate(db));
  assert.equal(db.getFirstSync('PRAGMA user_version').user_version, 4);
  assert.equal(
    db.getFirstSync("SELECT payload FROM strength_records WHERE id='x'").payload,
    'invalid',
  );
  assert.equal(db.getFirstSync("SELECT 1 FROM sqlite_master WHERE name='streak_days'"), null);
});
test('immutable files and account-scoped independent links survive replacement', () => {
  const { db } = setup(),
    a = photos(db, 'a');
  a.replace('template', { id: 'asset', path: 'private:a' });
  a.copy('template', 'copy');
  a.copy('template', 'event');
  assert.equal(a.replace('copy', { id: 'b', path: 'private:b' }), undefined);
  assert.equal(a.uri('template'), 'private:a');
  assert.equal(photos(db, 'b').uri('template'), undefined);
  assert.equal(a.replace('template'), undefined);
  assert.equal(a.replace('event'), 'private:a');
  assert.equal(photos(db, 'a').uri('copy'), 'private:b');
  assert.throws(() => a.replace('copy', { id: 'b', path: 'private:c' }));
  assert.equal(a.uri('copy'), 'private:b');
});
for (const [width, fontScale] of [
  [320, 1],
  [360, 1],
  [412, 1.3],
  [800, 1],
  [1280, 2],
])
  test('responsive sizing ' + width + 'dp at ' + fontScale, () => {
    const s = layout(width, fontScale);
    assert.ok(s.calendar / 7 >= 48);
    assert.ok(s.calendar >= Math.min(width, 600) - s.inset * 2);
    if (width <= 360 || fontScale === 2) assert.ok(s.stack);
  });
test('weekly rest credit cannot duplicate workout XP or suppress the first flame', () => {
  const { s, j, db } = setup(),
    now = time(1);
  j.saveEvent({ id: 'rest', kind: 'rest', date: dayKey(now), title: 'Rest' }, now);
  assert.equal(s.read(now).active, false);
  const w = workout(1);
  ledger(db, 'a').finish(w);
  s.register(w);
  assert.equal(s.read(now).active, true);
  assert.equal(j.xp().filter((e) => e.id.startsWith('day:')).length, 1);
});
test('known incomplete records, drafts and missing exercises never qualify', () => {
  const w = workout(1);
  for (const broken of [
    { ...w, ended: null },
    { ...w, entries: [] },
    { ...w, entries: [null] },
    { ...w, entries: [{ logs: [null] }] },
    { ...w, entries: [{ minimum: 'invalid', logs: [{ done: true }] }] },
  ])
    assert.equal(validActivity(broken), false);
});
test('duplicate freezes and future protections never spend the same inventory twice', () => {
  const { s, j } = setup(),
    now = time(9);
  j.saveEvent({ kind: 'protected', title: 'P', id: 'holiday', date: dayKey(time(8)) }, now);
  for (const n of [5, 6, 8, 9, 10]) assert.equal(s.protect(dayKey(time(n)), now), false);
  assert.equal(s.read(now).freezes, 2);
  assert.equal(s.protect(dayKey(time(7)), now), true);
  j.deleteEvent('freeze:' + dayKey(time(7)));
  assert.equal(s.protect(dayKey(time(7)), now), false);
  assert.equal(s.read(now).freezes, 1);
});

test('history totals reject malformed reps and ignore unchecked sets', () => {
  assert.equal(totalReps([{ logs: [log('12'), log('9', '', false), null, log('3')] }]), 15);
  assert.equal(totalReps([{ logs: [log('Infinity'), log('12')] }]), null);
  assert.equal(totalReps([{ logs: [] }]), null);
  assert.equal(totalReps([{ logs: [log('12'), log('')] }]), null);
  assert.equal(goalProgress(999, 1000).percent, 99);
  assert.equal(goalProgress(1000, 1000).percent, 100);
});

test('manual protection closes a goal without duplicate XP or another activity', () => {
  const { s, j } = setup();
  s.register(workout(1));
  s.select(7, time(1));
  for (const i of [2, 3, 4, 6, 8, 9]) s.register(workout(i));
  assert.equal(s.read(time(9)).count, 2);
  j.saveEvent({ id: 'holiday', date: dayKey(time(7)), title: 'Pausa', kind: 'protected' }, time(9));
  const day = s.read(time(9));
  assert.equal(day.total, 7);
  assert.equal(day.count, 7);
  assert.deepEqual(day.options, [14, 30, 60]);
  assert.equal(day.freezes, 2);
  assert.deepEqual(j.xp(), []);
});

test('removing event, template and draft releases only the last private photo link', async () => {
  const { db, j, repo } = setup();
  const a = photos(db, 'a');
  const id = '11223344-abcd-4abc-8abc-112233445566';
  const path = 'file:///private/kynex-photos/a/' + id + '.jpg';
  repo.save({ ...template, revision: 0 });
  a.replace('p', { id, path });
  j.saveEvent({ id: 'event', templateId: 'p', kind: 'workout', title: 'A', date: '2026-12-01' });
  a.copy('p', 'event'); // Legacy occurrence with its own reference.
  repo.begin({ ...start('session', template, time(1)), eventId: 'event' });
  const erased = [];
  const collect = () => collectPhotos(db, 'a', 'file:///private/', async (uri) => erased.push(uri));
  j.deleteEvent('event');
  assert.equal(a.uri('event'), undefined);
  repo.deleteTemplate('p');
  await collect();
  assert.deepEqual(erased, []);
  assert.equal(a.uri('session'), path);
  repo.discard('session');
  assert.equal(a.uri('session'), undefined);
  await collectPhotos(db, 'b', 'file:///private/', async () => assert.fail());
  await collect();
  await collect();
  assert.deepEqual(erased, [path]);
});

test('photo cleanup respects rollback, owner paths, legacy photos and shared assets', async () => {
  const { db, j } = setup();
  j.saveEvent({ id: 'e', kind: 'workout', date: '2026-12-02', title: 'B' });
  j.setPhoto('e', 'data:image/jpeg;base64,old');
  db.execSync(
    "CREATE TRIGGER fail_photo BEFORE DELETE ON journey_records WHEN OLD.kind='setting' BEGIN SELECT RAISE(ABORT,'busy'); END",
  );
  assert.throws(() => j.deleteEvent('e'));
  assert.equal(j.events().length, 1);
  assert.ok(j.photo('e'));
  db.execSync('DROP TRIGGER fail_photo');
  j.deleteEvent('e');
  assert.equal(j.photo('e'), undefined);
  const id = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
  const path = 'file:///private/kynex-photos/b/' + id + '.jpg';
  db.runSync('INSERT INTO photo_assets VALUES(?,?,?)', 'a', id, path);
  const erased = [];
  await collectPhotos(db, 'a', 'file:///private/', async (uri) => erased.push(uri));
  assert.deepEqual(erased, []);
  assert.equal(db.getFirstSync('SELECT path FROM photo_assets').path, path);
});

test('interrupted photo reservation is recoverable while live writes are protected', async () => {
  const { db } = setup();
  const repo = photos(db, 'a');
  const id = 'abcdef00-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
  const path = 'file:///private/kynex-photos/a/' + id + '.jpg';
  const removed = [];
  const erase = async (uri) => removed.push(uri);
  repo.reserve({ id, path });
  await collectPhotos(db, 'a', 'file:///private/', erase, new Set([path]));
  assert.deepEqual(removed, []);
  repo.replace('event', { id, path }, true);
  await collectPhotos(db, 'a', 'file:///private/', erase);
  assert.equal(repo.uri('event'), path);
  repo.replace('event');
  await collectPhotos(db, 'a', 'file:///private/', erase);
  assert.deepEqual(removed, [path]);
  assert.throws(() => repo.replace('event', { id, path }, true));
  repo.reserve({ id, path });
  migrate(db);
  await collectPhotos(db, 'a', 'file:///private/', erase);
  assert.deepEqual(removed, [path, path]);
});
