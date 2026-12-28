import test from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import { repository, start, completeNext } from '../src/strength/model.ts';
import {
  backup, configure, linkLocal, prepareCloud, previewBackup, restoreBackup, stage, status,
  synchronize, reconcile,
} from '../src/data/cloud.ts';

const source = 'demo-local', owner = 'ana', other = 'bia';
const clock = Date.UTC(2026, 3, 22, 15);
function device() {
  const db = database();
  migrate(db);
  prepareCloud(db);
  for (const id of [source, owner, other])
    localStore(db).save({ id, display_name: 'Mesmo nome', timezone: 'UTC' },
      false, id === source ? 'light' : 'dark');
  return db;
}
function legacy(db) {
  const strength = repository(db, source);
  const exercise = { id: 'custom', name: 'Teste', muscle: 'Peito', equipment: 'Máquina', instructions: '' };
  strength.add(exercise);
  const t = { id: 'plan', name: 'A', revision: 0, archived: false,
    entries: [{ exercise, method: 'Tradicional', protocol: '', rest: '0', sets: '1' }] };
  strength.save(t);
  const w = start('workout', strength.read().templates[0], clock);
  strength.begin(w);
  strength.change(w.id, current => {
    const result = completeNext(current, 0, 0, clock + 1000, 'one');
    Object.assign(result.entries[0].logs[0], { load: '18', reps: '8' });
    return result;
  });
  strength.finish(w, clock + 3000);
  db.runSync("insert into journey_records values(?,'event','day',?)", source,
    JSON.stringify({id: 'day', kind: 'workout', date: '2026-04-22', title: 'Teste'}));
  db.runSync("insert into photo_assets values(?,'asset','data:image/jpeg;base64,AAAA')", source);
  db.runSync("insert into photo_links values(?,'workout','asset')", source);
}
function cardio(db) {
  db.runSync("insert into tracks values(?,'cardio','2026-04-22',?,?)", source,
    JSON.stringify({id: 'cardio', sport: 'Pedal', started: clock, ended: clock + 15000,
      elapsed: 15000, meters: 25, valid: false, pointCount: 1, status: 'review'}),
    JSON.stringify([{lat: 0, lon: 0, at: clock}]));
}

test('perfil 0.4 atualizado do schema 6 mantém a origem e vincula uma única vez', () => {
  const db = device();
  legacy(db);
  db.execSync('DROP TABLE tracks; PRAGMA user_version=6;');
  migrate(db);
  const original = backup(db, source), before = backup(db, owner);
  const preview = previewBackup(db, owner, original, 'local');
  assert.equal(preview.workouts, 1);
  assert.equal(preview.templates, 1);
  assert.equal(preview.events, 1);
  assert.equal(preview.photos, 1);
  assert.equal(preview.kept, 1);
  assert.deepEqual(backup(db, owner), before);
  assert.equal(db.getFirstSync('SELECT * FROM cloud_import'), null);
  assert.deepEqual(linkLocal(db, owner), preview);
  assert.deepEqual(backup(db, source), original);
  assert.equal(localStore(db).read(owner).theme, 'dark');
  assert.throws(() => linkLocal(db, other));
  assert.throws(() => restoreBackup(db, other, original, true));
  assert.equal(repository(db, other).read().history.length, 0);
  assert.deepEqual(repository(db, owner).read(), repository(db, source).read());
});

test('backup 0.5 é aditivo, aceita linhas fora de ordem e mantém consentimentos separados', () => {
  const a = device(), b = device();
  legacy(a);
  cardio(a);
  const file = JSON.parse(JSON.stringify(backup(a, source)));
  file.rows.reverse();
  assert.throws(() => restoreBackup(b, owner, file));
  const summary = previewBackup(b, owner, file, 'legacy-file');
  assert.equal(summary.cardio, 1);
  assert.equal(summary.routes, 1);
  assert.deepEqual(restoreBackup(b, owner, file, true), summary);
  assert.equal(restoreBackup(b, owner, file, true).added, 0);
  assert.throws(() => restoreBackup(b, other, backup(b, owner), true));
  assert.throws(() => restoreBackup(b, other, backup(b, owner)));
  assert.equal(stage(b, owner).length, 0);
  configure(b, owner, { enabled: true, photos: false, routes: false });
  const pending = stage(b, owner);
  assert.ok(pending.some(r => r.entity === 'tracks'));
  assert.doesNotMatch(JSON.stringify(pending), /data:image|routes|photo_assets|photo_links/);
  const summaryData = JSON.parse(pending.find(r => r.entity === 'tracks').body.summary);
  assert.ok(!('route' in summaryData || 'points' in summaryData));
  configure(b, owner, { enabled: true, photos: true, routes: true });
  assert.equal(stage(b, owner).length, pending.length + 3);
});

test('divergências, IDs adulterados, JSON incompatível e anexos órfãos não deixam cópia parcial', () => {
  const db = device();
  legacy(db);
  cardio(db);
  const before = backup(db, owner);
  for (const change of [
    file => { file.format = 'outro'; },
    file => { file.rows.find(r => r.entity === 'routes').body.route = '[{"lat":200}]'; },
    file => { file.rows.find(r => r.entity === 'tracks').body.summary = '{}'; },
    file => { file.rows.find(r => r.entity === 'photo_links').body.asset = 'missing'; },
    file => { file.rows.find(r => r.entity === 'photo_assets').body.path = 'file:///privado'; },
    file => { file.rows.find(r => r.entity === 'strength_records').key = '["other"]'; },
    file => { file.rows.find(r => r.entity === 'device_preferences').body.owner = other; },
    file => { file.rows.find(r => r.entity === 'journey_records').body.payload = '{'; },
  ]) {
    const file = backup(db, source);
    change(file);
    assert.throws(() => restoreBackup(db, owner, file, true));
    assert.deepEqual(backup(db, owner), before);
  }
  db.runSync("insert into journey_records values(?,'event','day','{}')", owner);
  assert.equal(previewBackup(db, owner, backup(db, source), 'local').conflicts, 1);
  assert.throws(() => linkLocal(db, owner));
  assert.equal(db.getFirstSync('SELECT * FROM cloud_import'), null);
  assert.equal(repository(db, owner).read().history.length, 0);
});

test('duas instalações, mesma conta, histórico, carga, XP e repetição sem duplicação', async () => {
  const a = device(), b = device();
  legacy(a);
  cardio(a);
  linkLocal(a, owner);
  const options = { enabled: true, photos: false, routes: false };
  configure(a, owner, options);
  configure(b, owner, options);
  const rows = new Map();
  const api = {
    auth: { getUser: async () => ({ data: { user: { id: owner } } }) },
    async rpc(_, { changes, expected, after_rev, include_photos, include_routes }) {
      assert.equal(include_photos, false);
      assert.equal(include_routes, false);
      assert.equal(expected, owner);
      const accepted = changes.map(({ kind, key, body }) => {
        const id = kind + key;
        if (!rows.has(id)) rows.set(id, { kind, key, body, rev: rows.size + 1 });
        else assert.deepEqual(rows.get(id).body, body);
        return rows.get(id);
      });
      return { data: { owner, accepted, conflicts: [], page: [...rows.values()].filter(r => r.rev > after_rev) } };
    },
  };
  await synchronize(a, owner, api);
  await synchronize(b, owner, api);
  await synchronize(b, owner, api);
  const [history] = repository(b, owner).read().history;
  assert.equal(history.entries[0].logs[0].load, '18');
  assert.deepEqual(repository(a, owner).read(), repository(b, owner).read());
  assert.equal(status(b, owner).pending, 0);
  assert.equal(b.getFirstSync('SELECT count(*) n FROM streak_days').n, 1);
  assert.equal(b.getFirstSync('SELECT route FROM tracks').route, '[]');
  assert.equal(b.getFirstSync('SELECT * FROM photo_assets'), null);
  assert.deepEqual(b.getAllSync('SELECT * FROM xp_transactions WHERE owner=?', owner),
    a.getAllSync('SELECT * FROM xp_transactions WHERE owner=?', owner));
  configure(b, other, options);
  await assert.rejects(synchronize(b, other, api));
  assert.equal(repository(b, other).read().history.length, 0);
  reconcile(b, owner, [{ owner, entity: 'device_preferences', key: '[]', body: null, rev: 100 }], 100);
  assert.equal(localStore(b).read(owner).theme, 'system');
  assert.equal(localStore(b).read(other).theme, 'dark');
});
