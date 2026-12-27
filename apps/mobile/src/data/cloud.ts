import type { SQLiteDatabase as DB } from 'expo-sqlite';
import type { SupabaseClient } from '@supabase/supabase-js';

// Only these domain rows cross the device boundary. Never copy a database file,
// session, transient timer, unfinished session, filesystem path or another owner.
const keys: Record<string, string[]> = {
  strength_records: ['kind', 'id', 'revision'],
  tracks: ['id'],
  journey_records: ['kind', 'id'],
  exercise_muscles: ['exercise_id', 'region'],
  training_profiles: [],
  training_plans: ['id'],
  training_plan_versions: ['id', 'revision'],
  training_plan_sessions: ['id', 'revision', 'weekday'],
  recovery_notes: ['id'],
  weekly_rules: ['since'],
  streak_days: ['day'],
  streak_goals: ['target'],
  streak_milestones: ['target'],
  freeze_transactions: ['id'],
  xp_transactions: ['id'],
  continuity_days: ['day'],
  wallet_entries: ['id'],
  store_items: ['id'],
  device_preferences: [],
  routes: ['id'],
  pictures: ['target'],
};
type Row = Record<string, string | number | null>;
type Item = { kind: string; key: string; body: Row | null };
type Revision = Item & { rev: number };
type State = {
  enabled: number;
  media: number;
  cursor: number;
  last: number;
  attempt: number;
  retry: number;
};
type Shadow = {
  kind: string;
  key: string;
  rev: number;
  baseline: string;
  pending: string | null;
  conflict: number;
};
const id = (i: Pick<Item, 'kind' | 'key'>) => i.kind + '|' + i.key;
const encode = (r: Row | null) => (r === null ? 'null' : JSON.stringify(r, Object.keys(r).sort()));
const sensitive = (k: string) => k === 'routes' || k === 'pictures';
const primary = (k: string, b: Row) => JSON.stringify(keys[k]!.map((col) => b[col]));
function ownerColumn(k: string) {
  return k === 'device_preferences' ? 'owner_id' : 'owner';
}
function setup(db: DB) {
  if (db.getFirstSync("select 1 from sqlite_master where type='table' and name='cloud_queue'"))
    return;
  db.withTransactionSync(() =>
    db.execSync(`
 create table if not exists cloud_state(owner text primary key,enabled integer default 0,media integer default 0,cursor integer default 0,last integer default 0,attempt integer default 0,retry integer default 0);
 create table if not exists cloud_queue(owner text,kind text,key text,rev integer default 0,baseline text default 'null',pending text,conflict integer default 0,primary key(owner,kind,key));`),
  );
}
export function status(db: DB, owner: string) {
  setup(db);
  const state = db.getFirstSync<State>('select * from cloud_state where owner=?', owner) ?? {
    enabled: 0,
    media: 0,
    cursor: 0,
    last: 0,
    attempt: 0,
    retry: 0,
  };
  const count = db.getFirstSync<{ pending: number; conflicts: number }>(
    'select count(pending) pending,coalesce(sum(conflict),0) conflicts from cloud_queue where owner=?',
    owner,
  )!;
  return { ...state, ...count };
}
export function configure(db: DB, owner: string, enabled: boolean, media: boolean) {
  setup(db);
  db.runSync(
    'insert into cloud_state(owner,enabled,media) values(?,?,?) on conflict(owner) do update set enabled=excluded.enabled, cursor=case when excluded.media>media then 0 else cursor end,media=excluded.media,retry=0',
    owner,
    +enabled,
    +media,
  );
}
export function backup(db: DB, owner: string, media = true) {
  const items: Item[] = [];
  for (const kind of Object.keys(keys)) {
    if (!media && sensitive(kind)) continue;
    const col = ownerColumn(kind);
    const query =
      kind === 'pictures'
        ? "select l.target,l.asset,a.path jpeg from photo_links l join photo_assets a on a.owner=l.owner and a.id=l.asset where l.owner=? and a.path like 'data:image/jpeg;base64,%'"
        : kind === 'routes'
          ? "select id,route points from tracks where owner=? and day is not null and route!='[]'"
          : kind === 'tracks'
            ? 'select id,day,summary from tracks where owner=? and day is not null'
            : 'select * from ' +
              kind +
              ' where ' +
              col +
              '=?' +
              (kind === 'strength_records' ? " and kind!='active'" : '');
    for (const body of db.getAllSync<Row>(query, owner)) {
      delete body[col];
      items.push({ kind, key: primary(kind, body), body });
    }
  }
  return items;
}
function validate(db: DB, i: Item) {
  const { kind: k, body: b, key } = i;
  if (!Object.hasOwn(keys, k)) throw Error('entity');
  const parts = JSON.parse(key);
  if (
    !Array.isArray(parts) ||
    parts.length !== keys[k]!.length ||
    parts.some((v) => typeof v !== 'string' && !Number.isSafeInteger(v))
  )
    throw Error('key');
  if (!b) return;
  const cols =
    k === 'routes'
      ? ['id', 'points']
      : k === 'pictures'
        ? ['target', 'asset', 'jpeg']
        : db
            .getAllSync<{ name: string }>('pragma table_info(' + k + ')')
            .map((c) => c.name)
            .filter((c) => c !== ownerColumn(k) && c !== 'route');
  if (
    primary(k, b) !== key ||
    Object.keys(b).length !== cols.length ||
    !cols.every(
      (c) =>
        Object.hasOwn(b, c) && (b[c] === null || typeof b[c] === 'string' || Number.isFinite(b[c])),
    )
  )
    throw Error('shape');
  if (k === 'strength_records' && !['history', 'exercise', 'template'].includes(String(b.kind)))
    throw Error('active');
  if (k === 'tracks' && !b.day) throw Error('active');
  for (const col of ['summary', 'payload', 'points'])
    if (col in b) {
      const v = JSON.parse(String(b[col]));
      if (col === 'points' && !Array.isArray(v)) throw Error('route');
      if ((k === 'tracks' || k === 'strength_records') && (!v || v.id !== b.id)) throw Error('id');
      if (k === 'tracks' && ('points' in v || v.ended == null)) throw Error('route');
      if (
        k === 'strength_records' &&
        b.kind === 'history' &&
        (!Array.isArray(v.entries) || v.ended == null)
      )
        throw Error('history');
    }
  if (k === 'pictures' && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(String(b.jpeg)))
    throw Error('picture');
}
function apply(db: DB, owner: string, i: Item) {
  validate(db, i);
  const { kind: k, key, body: b } = i;
  const parts = JSON.parse(key);
  if (k === 'routes') {
    if (
      !db.runSync(
        'update tracks set route=? where owner=? and id=? and day is not null',
        b?.points ?? '[]',
        owner,
        parts[0],
      ).changes &&
      b
    )
      throw Error('route');
    return;
  }
  if (k === 'pictures') {
    db.runSync('delete from photo_links where owner=? and target=?', owner, parts[0]);
    if (b) {
      db.runSync('insert or ignore into photo_assets values(?,?,?)', owner, b.asset!, b.jpeg!);
      db.runSync('insert into photo_links values(?,?,?)', owner, b.target!, b.asset!);
    }
    return;
  }
  const col = ownerColumn(k);
  if (!b) {
    db.runSync(
      'delete from ' +
        k +
        ' where ' +
        col +
        '=?' +
        keys[k]!.map((c) => ' and ' + c + '=?').join(''),
      owner,
      ...parts,
    );
    return;
  }
  const row: Row = { ...b, [col]: owner };
  if (k === 'tracks') row.route = '[]';
  const columns = Object.keys(row);
  const mutable = columns.filter((c) => c !== col && !keys[k]!.includes(c) && c !== 'route');
  db.runSync(
    'insert into ' +
      k +
      ' (' +
      columns.join(',') +
      ') values (' +
      columns.map(() => '?').join(',') +
      ') on conflict (' +
      [col, ...keys[k]!].join(',') +
      ') do ' +
      (mutable.length
        ? 'update set ' + mutable.map((c) => c + '=excluded.' + c).join(',')
        : 'nothing'),
    ...Object.values(row),
  );
}
// Restore only into missing slots. Keep the local profile intact on any error.
export function restore(db: DB, owner: string, items: Item[]) {
  const current = new Map(backup(db, owner).map((i) => [id(i), i]));
  let inserted = 0,
    skipped = 0;
  db.withTransactionSync(() => {
    for (const item of items) {
      validate(db, item);
      if (!item.body || current.has(id(item))) {
        skipped++;
        continue;
      }
      apply(db, owner, item);
      current.set(id(item), item);
      inserted++;
    }
  });
  return { inserted, skipped };
}
function stage(db: DB, owner: string, media: boolean) {
  const old = new Map(
    db.getAllSync<Shadow>('select * from cloud_queue where owner=?', owner).map((r) => [id(r), r]),
  );
  const items = backup(db, owner, media);
  const seen = new Set(items.map(id));
  for (const s of old.values())
    if (!seen.has(id(s)) && (media || !sensitive(s.kind)))
      items.push({ kind: s.kind, key: s.key, body: null });
  const work: (Item & { base: number })[] = [];
  db.withTransactionSync(() => {
    for (const i of items) {
      const s = old.get(id(i)),
        value = encode(i.body);
      if (s?.conflict) continue;
      const pending = value === (s?.baseline ?? 'null') ? null : value;
      if ((s?.pending ?? null) !== pending)
        db.runSync(
          'insert into cloud_queue(owner,kind,key,pending) values(?,?,?,?) on conflict(owner,kind,key) do update set pending=excluded.pending',
          owner,
          i.kind,
          i.key,
          pending,
        );
      if (pending !== null) work.push({ ...i, base: s?.rev ?? 0 });
    }
  });
  return work;
}
const locks = new Set<string>();
export async function synchronize(
  db: DB,
  owner: string,
  client: SupabaseClient,
  manual = false,
  active = () => true,
) {
  const prefs = status(db, owner);
  if (!prefs.enabled || locks.has(owner) || (!manual && prefs.retry > Date.now())) return;
  locks.add(owner);
  try {
    const work = stage(db, owner, !!prefs.media);
    const { data, error } = await client.auth.getUser();
    if (error || data.user?.id !== owner) throw Error('session');
    let cursor = prefs.cursor,
      more = true,
      received = 0;
    function guard() {
      const now = status(db, owner);
      if (!active() || !now.enabled || now.media !== prefs.media) throw Error('paused');
    }
    while (more || work.length) {
      guard();
      const batch = [];
      let size = 0;
      while (work.length && batch.length < 32) {
        const bytes = JSON.stringify(work[0]).length;
        if (size && size + bytes > 650000) break;
        size += bytes;
        batch.push(work.shift()!);
      }
      const result = await client.rpc('cloud_exchange', {
        expected: owner,
        after_rev: cursor,
        changes: batch,
      });
      guard();
      const reply = result.data;
      if (result.error || reply?.owner !== owner || !Array.isArray(reply.page))
        throw Error('network');
      const current = new Map(backup(db, owner, !!prefs.media).map((i) => [id(i), encode(i.body)]));
      const sent = new Map(batch.map((i) => [id(i), i]));
      db.withTransactionSync(() => {
        for (const ack of reply.accepted) {
          const i = sent.get(id(ack));
          if (!i) throw Error('ack');
          db.runSync(
            'update cloud_queue set rev=?,baseline=?,pending=null where owner=? and kind=? and key=?',
            ack.rev,
            encode(i.body),
            owner,
            i.kind,
            i.key,
          );
        }
        for (const c of reply.conflicts)
          db.runSync(
            'update cloud_queue set conflict=1 where owner=? and kind=? and key=?',
            owner,
            c.kind,
            c.key,
          );
        for (const change of reply.page as Revision[]) {
          if (!Number.isSafeInteger(change.rev) || change.rev <= cursor) throw Error('cursor');
          cursor = change.rev;
          if (!prefs.media && sensitive(change.kind)) continue;
          const sh = db.getFirstSync<Shadow>(
            'select * from cloud_queue where owner=? and kind=? and key=?',
            owner,
            change.kind,
            change.key,
          );
          if (sh && sh.rev >= change.rev) continue;
          const local = current.get(id(change)) ?? 'null',
            next = encode(change.body);
          const conflict = local !== next && local !== (sh?.baseline ?? 'null');
          if (!conflict && local !== next) {
            apply(db, owner, change);
            received++;
          }
          db.runSync(
            'insert into cloud_queue(owner,kind,key,rev,baseline,pending,conflict) values(?,?,?,?,?,?,?) on conflict(owner,kind,key) do update set rev=excluded.rev,baseline=excluded.baseline,pending=excluded.pending,conflict=excluded.conflict',
            owner,
            change.kind,
            change.key,
            change.rev,
            next,
            conflict ? local : null,
            +conflict,
          );
        }
        if (reply.page.length)
          db.runSync('update cloud_state set cursor=? where owner=?', cursor, owner);
      });
      more = reply.page.length === 32;
    }
    if (!status(db, owner).conflicts)
      db.runSync(
        'update cloud_state set last=?,attempt=0,retry=0 where owner=?',
        Date.now(),
        owner,
      );
    return received;
  } catch {
    const delay = Math.min(900000, 5000 * 2 ** Math.min(prefs.attempt, 8));
    db.runSync(
      'update cloud_state set attempt=attempt+1,retry=? where owner=?',
      Date.now() + delay,
      owner,
    );
    throw Error('sync');
  } finally {
    locks.delete(owner);
  }
}
export function resolveNext(db: DB, owner: string, useRemote: boolean) {
  const s = db.getFirstSync<Shadow>(
    'select * from cloud_queue where owner=? and conflict=1 order by rev limit 1',
    owner,
  );
  if (!s) return;
  const item = { kind: s.kind, key: s.key, body: JSON.parse(s.baseline) };
  if (useRemote && ['tracks', 'strength_records', 'xp_transactions'].includes(s.kind))
    throw Error('Preserve historical data');
  db.withTransactionSync(() => {
    if (useRemote) apply(db, owner, item);
    db.runSync(
      'update cloud_queue set pending=null,conflict=0 where owner=? and kind=? and key=?',
      owner,
      s.kind,
      s.key,
    );
  });
}
