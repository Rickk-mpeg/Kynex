import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate } from '../src/data/local.ts';
import { previewArchive } from '../src/activity/archive.ts';
import { tracks } from '../src/activity/repository.ts';

test('consulta do arquivo antigo não envia dados, valida a sessão de novo e evita duplicação', async () => {
  const db = database(), owner = crypto.randomUUID(), id = crypto.randomUUID();
  migrate(db);
  let current = owner;
  const item = {
    id, type: 'Pedal', day: '2025-01-01', started: 1735743600000, ended: 1735743670000,
    meters: 95, elapsed: 70000, pointCount: 3, climb: 0,
  };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: current } } }) },
    from(table) {
      assert.equal(table, 'activity_archive');
      return {
        select() { return this; },
        eq(_, who) { assert.equal(who, owner); return this; },
        order() { return this; },
        limit() { return { data: [{ owner, id, payload: item }], gt: () => ({ data: [] }) }; },
      };
    },
  };
  const plan = await previewArchive(db, owner, client);
  assert.equal(plan.cardio, 1);
  assert.equal(tracks(db, owner).history().length, 0);
  current = crypto.randomUUID();
  await assert.rejects(plan.restore(() => true));
  current = owner;
  await assert.rejects(plan.restore(() => false));
  assert.equal(await plan.restore(() => true), 1);
  assert.equal((await previewArchive(db, owner, client)).cardio, 0);
  assert.equal(tracks(db, owner).history()[0].day, item.day);
  assert.deepEqual(tracks(db, owner).route(id), []);
});
