import { exchange, snapshots } from '../src/activity/archive.ts';
import { repository, start, completeNext } from '../src/strength/model.ts';
import { catalog } from '../src/strength/catalog.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import { begin, sample, transition, rate, qualifies, sports } from '../src/activity/track.ts';
import { tracks, timeline } from '../src/activity/repository.ts';
import { ledger } from '../src/journey/rewards.ts';
import { wallet } from '../src/journey/wallet.ts';
import { streakStore } from '../src/journey/streak.ts';
import { dayKey } from '../src/journey/dates.ts';
const now = +new Date(2025, 11, 28, 12);
const fix = (s, lon = 0) => ({ lat: 0, lon, accuracy: 4, alt: 5, at: now + s * 1000 });
function fixture(id = 'run', sport = 'Corrida') {
  let t = begin(id, sport, now);
  for (let i = 0; i <= 6; i++) t = sample(t, fix(i * 10, i * 0.0001));
  return transition(t, 'review', now + 60000);
}
test('GPS rejects drift, poor accuracy, jumps, stale data and disconnected segments', () => {
  const t = sample(begin('x', 'Pedal', now), fix(0));
  for (const p of [fix(-1), fix(1, 1), fix(2, 0.000001), { ...fix(3), accuracy: 99 }, fix(4, NaN)])
    assert.equal(sample(t, p), t);
  const paused = transition(t, 'paused', now + 5000);
  assert.equal(sample(paused, fix(12)), paused);
  const resumed = sample(transition(paused, 'recording', now + 18000), fix(20, 1));
  assert.equal(resumed.meters, 0);
  const after = sample(resumed, fix(60, 2));
  assert.equal(after.meters, 0);
  assert.equal(transition(after, 'review', now + 62000).elapsed, 49000);
  assert.equal(rate('Corrida', 2), '8:20 min/km');
  assert.equal(rate('Pedal', 5), '18.0 km/h');
  assert.equal(qualifies(after), false);
});
test('schema 6 upgrade, single active track per owner, rollback and rewards shared across activities', () => {
  const db = database();
  migrate(db);
  db.execSync('DROP TABLE tracks; PRAGMA user_version=6');
  migrate(db);
  migrate(db);
  const a = tracks(db, 'a'),
    b = tracks(db, 'b');
  const t = fixture();
  a.checkpoint(t);
  assert.deepEqual(a.current(), t);
  assert.throws(() => a.checkpoint(fixture('other')));
  assert.equal(b.current(), undefined);
  db.execSync(
    "CREATE TRIGGER fail_xp BEFORE INSERT ON xp_transactions BEGIN SELECT RAISE(ABORT,'full'); END",
  );
  assert.throws(() => a.save(t.id, ''));
  assert.deepEqual(a.current(), t);
  db.execSync('DROP TRIGGER fail_xp');
  for (const sport of sports) {
    const item = sport === 'Corrida' ? t : fixture(sport, sport);
    a.checkpoint(item);
    a.save(item.id, '');
    assert.throws(() => a.save(item.id, ''));
    assert.throws(() => a.checkpoint(item));
  }
  assert.equal(a.history().length, 3);
  assert.ok(a.history().every((r) => r.valid && r.meters > 66 && r.meters < 67 && !r.points));
  a.edit(t.id, ' Nota ');
  assert.equal(a.history().at(-1).notes, 'Nota');
  assert.equal(b.route(t.id).length, 0);
  assert.equal(a.route(t.id).length, 7);
  assert.equal(wallet(db, 'a').balance(), 10);
  assert.equal(streakStore(db, 'a').read(now + 61000).count, 1);
  assert.equal(
    ledger(db, 'a')
      .entries()
      .filter((x) => x.id === 'day:' + dayKey(now)).length,
    1,
  );
  const w = {
    id: 'w',
    started: now,
    ended: now + 75000,
    paused: null,
    pausedMs: 0,
    entries: [{ logs: [{ done: true }] }],
  };
  ledger(db, 'a').finish(w);
  streakStore(db, 'a').register(w);
  assert.equal(wallet(db, 'a').balance(), 10);
  const feed = timeline('a', [w], a.history());
  assert.equal(feed.length, 4);
  assert.equal(feed[0].type, 'Musculação');
  b.checkpoint(fixture());
  localStore(db).clear('a', true);
  assert.equal(a.history().length, 0);
  assert.ok(b.current());
});
test('partial GPS saves without rewards', () => {
  const db = database();
  migrate(db);
  const a = tracks(db, 'a');
  a.checkpoint(transition(sample(begin('x', 'Caminhada', now), fix(0)), 'review', now + 3000));
  a.save('x', '');
  assert.equal(wallet(db, 'a').balance(), 0);
  assert.deepEqual(ledger(db, 'a').entries(), []);
});

test('private archive across two devices, no route, replay, isolation, conflict and failed reads', async () => {
  const one = database(),
    two = database();
  migrate(one);
  migrate(two);
  const owner = crypto.randomUUID(),
    a = tracks(one, owner),
    id = crypto.randomUUID();
  const x = fixture(id);
  a.checkpoint(x);
  a.save(id, 'não enviar');
  const repo = repository(one, owner);
  const w = start(
    crypto.randomUUID(),
    {
      id: 'a',
      revision: 1,
      name: 'Ficha',
      entries: [
        { exercise: catalog[0], method: 'Tradicional', protocol: 'privado', sets: '1', rest: '0' },
      ],
    },
    now,
  );
  repo.begin(w);
  repo.change(w.id, (cur) => completeNext(cur, 0, 0, now + 1000, '1'));
  repo.finish(w, now + 2000);
  const rows = [];
  let error = false;
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: owner } } }) },
    from: () => ({
      insert: async (items) => {
        rows.push(...structuredClone(items));
        return { error: false };
      },
      select() {
        return this;
      },
      eq() {
        return this;
      },
      order() {
        return this;
      },
      limit() {
        return { data: rows, error, gt: () => ({ data: [] }) };
      },
    }),
  };
  assert.equal((await exchange(one, owner, client)).sent, 2);
  assert.doesNotMatch(JSON.stringify(rows), /não enviar|privado|points|longitude|lat"|xp"/);
  assert.equal((await exchange(two, owner, client)).received, 2);
  assert.equal((await exchange(two, owner, client)).received, 0);
  assert.equal(wallet(two, owner).balance(), 10);
  assert.deepEqual(snapshots(one, owner), snapshots(two, owner));
  await assert.rejects(exchange(two, 'other', client));
  error = true;
  await assert.rejects(exchange(two, owner, client));
  error = false;
  rows[0].payload.ended += 1;
  await assert.rejects(exchange(two, owner, client));
  assert.equal(snapshots(two, owner).length, 2);
});
