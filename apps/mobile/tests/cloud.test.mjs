import test from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import {
  backup,
  eraseCloudCache,
  restoreBackup,
  configure,
  prepareCloud,
  stage,
  linkLocal,
  synchronize,
  status,
  reconcile,
} from '../src/data/cloud.ts';

const owner = 'a';
function device() {
  const db = database();
  migrate(db);
  prepareCloud(db);
  localStore(db).save({ id: owner, display_name: 'A', timezone: 'UTC' }, false);
  configure(db, owner, { enabled: true, photos: false, routes: false });
  return db;
}
function backend() {
  let revision = 0;
  const rows = new Map();
  return {
    auth: { getUser: async () => ({ data: { user: { id: owner } } }) },
    rows,
    async rpc(_, { changes, after_rev }) {
      const accepted = [],
        conflicts = [];
      for (const { kind, key, base, body } of changes) {
        const id = kind + key,
          previous = rows.get(id);
        if (previous && JSON.stringify(previous.body) === JSON.stringify(body)) {
          accepted.push(previous);
          continue;
        }
        if ((previous?.rev ?? 0) !== base) {
          conflicts.push(previous);
          continue;
        }
        const row = { kind, key, body, rev: ++revision };
        rows.set(id, row);
        accepted.push(row);
      }
      return {
        data: {
          owner,
          accepted,
          conflicts,
          page: [...rows.values()]
            .filter((r) => r.rev > after_rev)
            .sort((a, b) => a.rev - b.rev)
            .slice(0, 32),
        },
      };
    },
  };
}
function add(db, id = '1', user = owner) {
  db.runSync("INSERT INTO journey_records VALUES(?,'event',?,'{}')", user, id);
  db.runSync("INSERT INTO xp_transactions VALUES(?,?,10,'Teste',1,null,1,'2026-01-01')", user, id);
}
test('offline outbox replays a lost acknowledgement once across two SQLite stores', async () => {
  const a = device(),
    b = device(),
    api = backend();
  add(a);
  const flaky = {
    ...api,
    rpc: async (...args) => {
      await api.rpc(...args);
      throw Error('offline');
    },
  };
  await assert.rejects(synchronize(a, owner, flaky));
  assert.equal(status(a, owner).pending, 2);
  await synchronize(a, owner, api);
  await synchronize(b, owner, api);
  await synchronize(b, owner, api);
  assert.equal(b.getFirstSync('select sum(amount) n from xp_transactions').n, 10);
  assert.equal(status(a, owner).pending, 0);
  assert.equal(api.rows.size, 2);
  a.runSync("delete from journey_records where owner='a'");
  await synchronize(a, owner, api);
  await synchronize(b, owner, api);
  assert.equal(b.getFirstSync('select * from journey_records'), null);
});
test('concurrent edits preserve losing version and never use a device timestamp', async () => {
  const a = device(),
    b = device(),
    api = backend();
  add(a);
  await synchronize(a, owner, api);
  await synchronize(b, owner, api);
  a.runSync("update journey_records set payload='1'");
  b.runSync("update journey_records set payload='2'");
  await synchronize(a, owner, api);
  await synchronize(b, owner, api);
  assert.equal(status(b, owner).conflicts, 1);
  assert.equal(b.getFirstSync('select payload from journey_records').payload, '1');
  assert.match(backup(b, owner).conflicts[0].body, /payload/);
});
test('separate consent for photos and routes, unrelated owner rejected', () => {
  const a = device();
  a.runSync("INSERT INTO tracks VALUES('a','1','2026-01-01','{}','[1]')");
  a.runSync("insert into photo_assets values('a','1','data:image/jpeg;base64,AAAA')");
  const changes = stage(a, owner);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].body.route, undefined);
  configure(a, owner, { enabled: true, photos: true, routes: true });
  assert.equal(stage(a, owner).length, 3);
  assert.throws(() => reconcile(a, owner, [{ ...changes[0], owner: 'b', rev: 2 }], 2));
  assert.equal(status(a, owner).cursor, 0);
});
test('legacy data requires a one-time explicit link and restoration is additive and owner-bound', () => {
  const a = device();
  const profile = { id: 'demo-local', display_name: 'Legado', timezone: 'UTC' };
  localStore(a).save(profile, false);
  add(a, 'session', profile.id);
  assert.equal(stage(a, owner).length, 0);
  linkLocal(a, owner);
  assert.throws(() => linkLocal(a, owner));
  assert.equal(stage(a, owner).length, 2);
  const file = JSON.parse(JSON.stringify(backup(a, owner)));
  const b = device();
  assert.throws(() => restoreBackup(b, 'b', file));
  restoreBackup(b, owner, file);
  restoreBackup(b, owner, file);
  assert.equal(b.getFirstSync('select count(*) n from xp_transactions').n, 1);
  assert.ok(localStore(a).read(profile.id).profile);
});
test('exclusão remove o UUID da importação sem liberar o legado para outra conta', () => {
  const db = device();
  const local = localStore(db);
  local.save({ id: 'demo-local', display_name: 'Legado', timezone: 'UTC' }, false);
  local.save({ id: 'b', display_name: 'B', timezone: 'UTC' }, false);
  configure(db, 'b', { enabled: true, photos: false, routes: false });
  add(db, 'from-legacy', 'demo-local');
  linkLocal(db, owner);
  const legacy = backup(db, 'demo-local');
  stage(db, owner);
  eraseCloudCache(db, 'b');
  assert.equal(db.getFirstSync('SELECT owner FROM cloud_import').owner, owner);
  configure(db, 'b', { enabled: true, photos: false, routes: false });
  local.clear(owner, true);
  eraseCloudCache(db, owner);
  assert.deepEqual(db.getFirstSync('SELECT * FROM cloud_import'), { source: 'demo-local', owner: null });
  assert.equal(db.getFirstSync('SELECT owner FROM cloud_meta').owner, 'b');
  assert.equal(db.getFirstSync('SELECT 1 FROM cloud_queue WHERE owner=?', owner), null);
  assert.ok(local.read('demo-local').profile);
  assert.throws(() => linkLocal(db, 'b'), /Origem já vinculada/);
  assert.throws(() => restoreBackup(db, 'b', legacy, true), /Origem já vinculada/);
});
