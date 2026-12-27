import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
const db = new PGlite();
await db.exec(
  `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email_confirmed_at timestamptz, email text);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create function auth.jwt() returns jsonb language sql as $$select current_setting('request.jwt.claims',true)::jsonb$$;grant usage on schema auth to authenticated,anon;`,
);
for (const f of [
  ...fs
    .readdirSync('supabase/migrations')
    .sort()
    .map((f) => 'supabase/migrations/' + f),
  ...fs
    .readdirSync('scripts')
    .filter((f) => f.endsWith('.sql'))
    .map((f) => 'scripts/' + f),
]) {
  try {
    await db.exec(fs.readFileSync(f, 'utf8'));
    console.log('PASS', f);
  } catch (e) {
    console.log('FAIL', f, e.message, e.where, e.detail, e.position);
    process.exit(1);
  }
}
import assert from 'node:assert/strict';
import database from '../apps/mobile/tests/database.cjs';
import { migrate } from '../apps/mobile/src/data/local.ts';
import {
  synchronize,
  configure,
  status,
  backup,
  restore,
  resolveNext,
} from '../apps/mobile/src/data/cloud.ts';
import { repository, start, completeNext } from '../apps/mobile/src/strength/model.ts';
import { catalog } from '../apps/mobile/src/strength/catalog.ts';
import { wallet } from '../apps/mobile/src/journey/wallet.ts';
const owner = crypto.randomUUID(),
  a = database(),
  b = database();
for (const device of [a, b]) {
  migrate(device);
  configure(device, owner, true, false);
}
await db.query('insert into auth.users(id,email_confirmed_at) values ($1,now())', [owner]);
await db.query("select set_config('request.jwt.claim.sub',$1,false)", [owner]);
await db.exec('set role authenticated');
let online = false,
  interrupt = false;
const client = {
  auth: { getUser: async () => ({ data: { user: online ? { id: owner } : null } }) },
  async rpc(name, { expected, after_rev, changes }) {
    assert.equal(name, 'cloud_exchange');
    const result = await db.query('select public.cloud_exchange($1,$2,$3) data', [
      expected,
      after_rev,
      JSON.stringify(changes),
    ]);
    if (interrupt) throw Error('lost acknowledgement');
    return result.rows[0];
  },
};
const sync = (device) => synchronize(device, owner, client, true);
const now = Date.now() - 90000;
const repo = repository(a, owner);
const w = start(
  crypto.randomUUID(),
  {
    id: 'a',
    revision: 1,
    name: 'Ficha',
    entries: [
      { exercise: catalog[0], method: 'Tradicional', protocol: 'treino', sets: '1', rest: '0' },
    ],
  },
  now,
);
repo.begin(w);
assert.ok(!backup(a, owner).some((i) => i.body.kind === 'active'));
repo.change(w.id, (cur) => completeNext(cur, 0, 0, now + 1000, '1'));
repo.finish(w, now + 2000);
a.runSync("insert into recovery_notes values(?, 'id',1,'test','original',null,null)", owner);
a.runSync(
  "insert into tracks values(?, 'run','2026-01-02',?,'[1]')",
  owner,
  JSON.stringify({ id: 'run', ended: now, notes: 'nota' }),
);
for (let i = 0; i < 40; i++)
  a.runSync("insert into recovery_notes values(?,?,1,'test','n',null,null)", owner, String(i));
await assert.rejects(sync(a));
assert.ok(status(a, owner).pending > 0 && status(a, owner).retry > Date.now());
online = true;
interrupt = true;
await assert.rejects(sync(a));
interrupt = false;
await sync(a);
await sync(b);
await sync(b);
assert.equal(status(a, owner).pending, 0);
assert.equal(status(b, owner).conflicts, 0);
assert.equal(repository(b, owner).journeyData().history.length, 1);
assert.equal(wallet(b, owner).balance(), 10);
assert.equal(b.getFirstSync('select count(*) n from streak_days').n, 1);
assert.equal(b.getFirstSync('select route from tracks').route, '[]');
assert.equal(backup(b, crypto.randomUUID()).length, 0);
configure(a, owner, true, true);
configure(b, owner, true, true);
await sync(a);
await sync(b);
assert.equal(b.getFirstSync('select route from tracks').route, '[1]');
a.runSync("update recovery_notes set note='A' where id='id'");
b.runSync("update recovery_notes set note='B' where id='id'");
await sync(a);
await sync(b);
assert.equal(status(b, owner).conflicts, 1);
assert.equal(b.getFirstSync("select note from recovery_notes where id='id'").note, 'B');
resolveNext(b, owner, true);
assert.equal(b.getFirstSync("select note from recovery_notes where id='id'").note, 'A');
a.runSync("delete from recovery_notes where id='id'");
await sync(a);
await sync(b);
assert.equal(b.getFirstSync("select note from recovery_notes where id='id'"), null);
const copy = database();
migrate(copy);
const rows = JSON.parse(JSON.stringify(backup(a, owner)));
assert.equal(restore(copy, owner, rows).inserted, rows.length);
assert.equal(restore(copy, owner, rows).inserted, 0);
assert.deepEqual(backup(copy, owner), backup(a, owner));
assert.throws(() => restore(copy, 'other', [rows[0], { kind: 'auth.users', key: '[]', body: {} }]));
assert.equal(backup(copy, 'other').length, 0);
console.log(
  'PASS two SQLite devices / PostgreSQL, interruption, cursor, isolation, offline activity, XP, routes, concurrent edit, tombstone, restore and rollback',
);
await db.close();
