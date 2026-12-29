import { checkBackupRow } from './backupValidation.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { SupabaseClient } from '@supabase/supabase-js';

type DB = SQLiteDatabase;
type Row = Record<string, string | number | null>;
type RecordData = { entity: string; key: string; body: Row | null };
type Change = RecordData & { base: number };
type Remote = RecordData & { rev: number; owner: string };
type Options = { photos: boolean; routes: boolean };
const tables = [
  'device_preferences',
  'strength_records',
  'journey_records',
  'xp_transactions',
  'exercise_muscles',
  'training_profiles',
  'training_plans',
  'training_plan_versions',
  'training_plan_sessions',
  'streak_days',
  'streak_goals',
  'streak_milestones',
  'freeze_transactions',
  'weekly_rules',
  'continuity_days',
  'wallet_entries',
  'store_items',
  'recovery_notes',
  'tracks',
  'routes',
  'photo_assets',
  'photo_links',
];
const ownerField = (t: string) => (t === 'device_preferences' ? 'owner_id' : 'owner');
const allowed = (t: string, o: Options) =>
  tables.includes(t) && (t !== 'routes' || o.routes) && (!t.startsWith('photo_') || o.photos);
const idOf = (r: RecordData) => JSON.stringify([r.entity, r.key]);
const canonical = (r: Row | null) => (r ? JSON.stringify(r, Object.keys(r).sort()) : 'null');
const empty = { photos: false, routes: false };
export function prepareCloud(db: DB) {
  db.execSync(`CREATE TABLE IF NOT EXISTS cloud_meta(owner TEXT PRIMARY KEY,cursor INTEGER DEFAULT 0,last INTEGER DEFAULT 0,photos INTEGER DEFAULT 0,routes INTEGER DEFAULT 0,enabled INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS cloud_base(owner TEXT,entity TEXT,key TEXT,rev INTEGER,body TEXT,PRIMARY KEY(owner,entity,key));
 CREATE TABLE IF NOT EXISTS cloud_queue(owner TEXT,entity TEXT,key TEXT,base INTEGER,body TEXT,PRIMARY KEY(owner,entity,key));
 CREATE TABLE IF NOT EXISTS cloud_conflicts(owner TEXT,entity TEXT,key TEXT,rev INTEGER,body TEXT,PRIMARY KEY(owner,entity,key,rev));
 CREATE TABLE IF NOT EXISTS cloud_import(source TEXT PRIMARY KEY,owner TEXT);`);
}
export function status(db: DB, owner: string) {
  const m = db.getFirstSync<{
    cursor: number;
    last: number;
    photos: number;
    routes: number;
    enabled: number;
  }>('SELECT * FROM cloud_meta WHERE owner=?', owner);
  const count = (table: string) =>
    db.getFirstSync<{ n: number }>('SELECT count(*) n FROM ' + table + ' WHERE owner=?', owner)!.n;
  return {
    cursor: m?.cursor ?? 0,
    last: m?.last ?? 0,
    photos: !!m?.photos,
    routes: !!m?.routes,
    enabled: !!m?.enabled,
    pending: count('cloud_queue'),
    conflicts: count('cloud_conflicts'),
  };
}
export function configure(db: DB, owner: string, options: Options & { enabled: boolean }) {
  db.runSync(
    'INSERT INTO cloud_meta(owner,enabled,photos,routes) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET enabled=excluded.enabled,photos=excluded.photos,routes=excluded.routes,cursor=0',
    owner,
    +options.enabled,
    +options.photos,
    +options.routes,
  );
}
function schema(db: DB, t: string) {
  if (!tables.includes(t)) throw Error('Entidade inválida');
  if (t === 'routes') return { columns: ['id', 'route'], pk: ['id'] };
  const info = db
    .getAllSync<{ name: string; pk: number }>('PRAGMA table_info(' + t + ')')
    .filter((c) => c.name !== ownerField(t) && c.name !== 'route');
  return {
    columns: info.map((c) => c.name),
    pk: info
      .filter((c) => c.pk)
      .sort((a, b) => a.pk - b.pk)
      .map((c) => c.name),
  };
}
export function records(db: DB, owner: string, options = empty, backup = false) {
  const out = new Map<string, RecordData>();
  for (const entity of tables) {
    if (!allowed(entity, options)) continue;
    const { columns, pk } = schema(db, entity);
    const from = entity === 'routes' ? 'tracks' : entity;
    const filter = backup
      ? ''
      : from === 'tracks'
        ? ' AND day IS NOT NULL'
        : entity === 'strength_records'
          ? " AND kind<>'active'"
          : '';
    for (const body of db.getAllSync<Row>(
      'SELECT ' +
        columns.join(',') +
        ' FROM ' +
        from +
        ' WHERE ' +
        ownerField(entity) +
        '=?' +
        filter,
      owner,
    )) {
      if (!backup && entity === 'journey_records' && String(body.id).startsWith('photo:')) continue;
      if (
        !backup &&
        entity === 'photo_assets' &&
        !String(body.path).startsWith('data:image/jpeg;base64,')
      )
        throw Error('Foto local incompatível');
      if (!backup && entity === 'routes' && body.route === '[]') continue;
      if (!backup && entity === 'tracks') {
        const summary = JSON.parse(String(body.summary));
        if ('route' in summary || 'points' in summary) throw Error('Rota dentro de resumo');
      }
      const row = { entity, key: JSON.stringify(pk.map((k) => body[k])), body };
      out.set(idOf(row), row);
    }
  }
  return out;
}
function validateRow(db: DB, r: RecordData, local: boolean) {
  const { entity: t, key, body } = r;
  const { columns, pk } = schema(db, t);
  const values = JSON.parse(key);
  if (!Array.isArray(values) || values.length !== pk.length ||
    values.some(v => !(typeof v === 'string' && v.length) && !Number.isSafeInteger(v)) ||
    JSON.stringify(values) !== key) throw Error('Chave inválida');
  if (body) {
    if (
      Object.keys(body).length !== columns.length ||
      columns.some(
        (k) =>
          !(k in body) ||
          !(body[k] === null || typeof body[k] === 'string' || Number.isFinite(body[k])),
      ) ||
      JSON.stringify(pk.map((k) => body[k])) !== key
    )
      throw Error('Registro inválido');
    if (
      !local &&
      ((t === 'strength_records' && body.kind === 'active') ||
        (t === 'tracks' && !body.day) ||
        (t === 'journey_records' && String(body.id).startsWith('photo:')))
    )
      throw Error('Dados reservados');
    if (
      t === 'photo_assets' &&
      !/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(String(body.path))
    )
      throw Error('Foto inválida');
    for (const field of ['summary', 'route', 'payload'])
      if (field in body && t !== 'journey_records') JSON.parse(String(body[field]));
  }
  return { columns, pk, values };
}
function apply(db: DB, owner: string, r: RecordData, local = false) {
  const { entity: t, body } = r;
  const { columns, pk, values } = validateRow(db, r, local);
  if (t === 'routes') {
    if (
      !db.runSync(
        'UPDATE tracks SET route=? WHERE owner=? AND id=?' + (local ? '' : ' AND day IS NOT NULL'),
        body?.route ?? '[]',
        owner,
        values[0],
      ).changes &&
      body
    )
      throw Error('Resumo ausente');
    return;
  }
  const field = ownerField(t);
  if (!body) {
    db.runSync(
      'DELETE FROM ' + t + ' WHERE ' + field + '=?' + pk.map((k) => ' AND ' + k + '=?').join(''),
      owner,
      ...values,
    );
    return;
  }
  const update = columns.filter((c) => !pk.includes(c)).map((c) => c + '=excluded.' + c);
  const fields = [field, ...columns, ...(t === 'tracks' ? ['route'] : [])];
  db.runSync(
    'INSERT INTO ' +
      t +
      ' (' +
      fields.join(',') +
      ') VALUES (' +
      fields.map(() => '?').join(',') +
      ') ON CONFLICT(' +
      [field, ...pk].join(',') +
      ') DO UPDATE SET ' +
      update.join(','),
    owner,
    ...columns.map((k) => body[k]!),
    ...(t === 'tracks' ? ['[]'] : []),
  );
}
type Saved = { entity: string; key: string; body: string; rev: number };
function bases(db: DB, owner: string) {
  return new Map(
    db
      .getAllSync<Saved>('SELECT * FROM cloud_base WHERE owner=?', owner)
      .map((r) => [idOf({ ...r, body: null }), r]),
  );
}
export function stage(db: DB, owner: string) {
  const opts = status(db, owner);
  if (!opts.enabled) return [];
  const present = records(db, owner, opts),
    base = bases(db, owner),
    out: Change[] = [];
  for (const [key, r] of base)
    if (allowed(r.entity, opts) && !present.has(key) && r.body !== 'null')
      present.set(key, { entity: r.entity, key: r.key, body: null });
  for (const [key, r] of present) {
    const previous = base.get(key);
    if (previous?.body !== canonical(r.body)) out.push({ ...r, base: previous?.rev ?? 0 });
  }
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM cloud_queue WHERE owner=?', owner);
    for (const r of out)
      db.runSync(
        'INSERT INTO cloud_queue VALUES(?,?,?,?,?)',
        owner,
        r.entity,
        r.key,
        r.base,
        canonical(r.body),
      );
  });
  // Remova vínculos antes dos arquivos, inclusive no limite entre duas páginas.
  return out.sort((a,b) => Number(a.entity === 'photo_assets' && !a.body) -
    Number(b.entity === 'photo_assets' && !b.body));
}
function ack(db: DB, owner: string, r: RecordData, rev: number) {
  db.runSync(
    'INSERT OR REPLACE INTO cloud_base VALUES(?,?,?,?,?)',
    owner,
    r.entity,
    r.key,
    rev,
    canonical(r.body),
  );
  db.runSync(
    'DELETE FROM cloud_queue WHERE owner=? AND entity=? AND key=?',
    owner,
    r.entity,
    r.key,
  );
}
export function reconcile(db: DB, owner: string, incoming: Remote[], cursor: number) {
  const opts = status(db, owner),
    present = records(db, owner, opts),
    base = bases(db, owner);
  db.withTransactionSync(() => {
    db.execSync('PRAGMA defer_foreign_keys=ON');
    for (const r of incoming) {
      if (r.owner !== owner || !allowed(r.entity, opts) || !Number.isSafeInteger(r.rev))
        throw Error('Conta diferente');
      const key = idOf(r),
        local = present.get(key)?.body ?? null,
        previous = base.get(key);
      if ((previous?.rev ?? 0) >= r.rev) continue;
      if (canonical(local) !== canonical(r.body)) {
        // Never discard concurrent edits. Archive the local variant before taking the committed server revision.
        if (canonical(local) !== (previous?.body ?? 'null'))
          db.runSync(
            'INSERT OR IGNORE INTO cloud_conflicts VALUES(?,?,?,?,?)',
            owner,
            r.entity,
            r.key,
            r.rev,
            canonical(local),
          );
        apply(db, owner, r);
      }
      ack(db, owner, r, r.rev);
    }
    db.runSync('UPDATE cloud_meta SET cursor=? WHERE owner=?', cursor, owner);
  });
}
type Wire = { kind: string; key: string; body: Row | null; rev: number };
function encode(r: Change) {
  const { entity, key, base, body } = r;
  if (entity === 'photo_assets' || entity === 'photo_links')
    return {
      kind: 'pictures',
      key: entity + ':' + key,
      base,
      body: body && { data: JSON.stringify(body) },
    };
  if (entity === 'routes')
    return { kind: entity, key, base, body: body && { id: body.id, points: body.route } };
  return { kind: entity, key, base, body };
}
function decode(r: Wire, owner: string): Remote {
  let { kind: entity, key, body, rev } = r;
  if (entity === 'pictures') {
    const cut = key.indexOf(':');
    entity = key.slice(0, cut);
    key = key.slice(cut + 1);
    if (!['photo_links', 'photo_assets'].includes(entity)) throw Error('Imagem incompatível');
    body = body && JSON.parse(String(body.data));
  } else if (entity === 'routes') body = body && { id: body.id!, route: body.points! };
  return { entity, key, body, rev, owner };
}
export async function synchronize(
  db: DB,
  owner: string,
  client: SupabaseClient,
  active = () => true,
) {
  const opts = status(db, owner);
  if (!opts.enabled || !active()) return;
  const user = await client.auth.getUser();
  if (!active() || user.error || user.data.user?.id !== owner) throw Error('Sessão indisponível');
  const queue = stage(db, owner);
  let cursor = opts.cursor;
  let more = true;
  let batches = 0;
  while (active() && (queue.length || more)) {
    if (++batches > 32) throw Error('Sincronização parcial. Retome do último lote confirmado.');
    let size = 0;
    const batch: Change[] = [];
    while (queue.length && batch.length < 40 && size < 650000) {
      const r = queue.shift()!;
      batch.push(r);
      size += JSON.stringify(r).length;
    }
    const changes = batch.map(encode);
    const { data, error } = await client.rpc('cloud_exchange', {
      expected: owner,
      after_rev: cursor,
      include_photos: opts.photos,
      include_routes: opts.routes,
      changes,
    });
    if (!active()) return;
    if (
      error ||
      data?.owner !== owner ||
      !Array.isArray(data.page) ||
      data.page.length > 32 ||
      !Array.isArray(data.accepted) ||
      !Array.isArray(data.conflicts) ||
      data.accepted.length + data.conflicts.length !== batch.length
    )
      throw Error('Envio pendente');
    db.withTransactionSync(() => {
      for (const result of data.accepted) {
        const index = changes.findIndex((c) => c.key === result.key && c.kind === result.kind);
        if (index < 0 || !Number.isSafeInteger(result.rev)) throw Error('Resposta inválida');
        ack(db, owner, batch[index]!, result.rev);
      }
      for (const conflict of data.conflicts) {
        // An immutable history revision already acknowledged on this device cannot be edited.
        if (conflict.rev <= cursor) {
          const index = changes.findIndex(
            (c) => c.key === conflict.key && c.kind === conflict.kind,
          );
          const row = batch[index]!;
          const previous = db.getFirstSync<Saved>(
            'SELECT * FROM cloud_base WHERE owner=? AND entity=? AND key=?',
            owner,
            row.entity,
            row.key,
          );
          if (previous && previous.rev === conflict.rev) {
            db.runSync(
              'INSERT OR IGNORE INTO cloud_conflicts VALUES(?,?,?,?,?)',
              owner,
              row.entity,
              row.key,
              conflict.rev,
              canonical(row.body),
            );
            apply(db, owner, { ...row, body: JSON.parse(previous.body) });
            ack(db, owner, { ...row, body: JSON.parse(previous.body) }, conflict.rev);
          }
        }
      }
    });
    const page: Wire[] = data.page;
    more = page.length === 32;
    if (page.length) {
      const next = page.at(-1)!.rev;
      if (!Number.isSafeInteger(next) || next <= cursor) throw Error('Cursor inválido');
      const incoming = page.map((r) => decode(r, owner)).filter((r) => allowed(r.entity, opts));
      reconcile(db, owner, incoming, next);
      cursor = next;
    }
  }
  if (active()) {
    if (stage(db, owner).length) throw Error('Revisão pendente');
    db.runSync('UPDATE cloud_meta SET last=? WHERE owner=?', Date.now(), owner);
  }
}
// Owner-filtered JSON. Never export the SQLite file, which may also contain other accounts.
export function backup(db: DB, owner: string) {
  return {
    format: 'kynex-7',
    owner,
    profile: db.getFirstSync('SELECT display_name,timezone FROM profile_cache WHERE id=?', owner),
    rows: [...records(db, owner, { photos: true, routes: true }, true).values()],
    conflicts: db.getAllSync(
      'SELECT entity,key,rev,body FROM cloud_conflicts WHERE owner=?',
      owner,
    ),
  };
}
type FileData = ReturnType<typeof backup>;
export type Source = 'local' | 'file' | 'legacy-file';
function recover(
  db: DB, owner: string, input: FileData, source: Source, preview: boolean,
) {
  const legacy = source !== 'file';
  if (!owner || !db.getFirstSync('SELECT 1 FROM profile_cache WHERE id=?', owner) ||
      (legacy && owner === 'demo-local') || input?.format !== 'kynex-7' ||
      input.owner !== (legacy ? 'demo-local' : owner) || !Array.isArray(input.rows) ||
      (input.conflicts !== undefined && !Array.isArray(input.conflicts)))
    throw Error('Arquivo incompatível ou de outra conta');
  const binding = db.getFirstSync<{ owner: string | null }>(
    "SELECT owner FROM cloud_import WHERE source='demo-local'",
  );
  if (legacy && binding && (source === 'local' || binding.owner !== owner))
    throw Error('Origem já vinculada');
  const present = records(db, owner, { photos: true, routes: true }, true);
  const seen = new Map<string, RecordData>();
  const counts = {
    added: 0, repeated: 0, kept: 0, conflicts: 0, workouts: 0, templates: 0,
    cardio: 0, photos: 0, routes: 0, events: 0, archived: input.conflicts?.length ?? 0,
  };
  // Validate every record, including existing IDs, before changing the destination.
  for (const r of input.rows) {
    if (!r?.body || typeof r.body !== 'object' || Array.isArray(r.body) ||
      !tables.includes(r.entity) || typeof r.key !== 'string') throw Error('Registro inválido');
    checkBackupRow(r.entity, r.body);
    const key = idOf(r);
    const same = seen.get(key);
    if (same) {
      if (canonical(same.body) !== canonical(r.body)) throw Error('Chave duplicada divergente');
      counts.repeated++;
      continue;
    }
    seen.set(key, r);
  }
  const rollback = new Error('Prévia');
  try {
    db.withTransactionSync(() => {
      if (source === 'local') {
        if (!input.profile) throw Error('Perfil local ausente');
        db.runSync('INSERT INTO cloud_import VALUES(?,?)', 'demo-local', owner);
      }
      // Backups can be reordered. Restore parents before attachments.
      const rows = [...seen.values()].sort((a,b) => tables.indexOf(a.entity) - tables.indexOf(b.entity));
      for (const r of rows) {
        const t = r.entity, body = r.body!, old = present.get(idOf(r));
        if (old) {
          validateRow(db, r, true);
          if (canonical(old.body) === canonical(body)) counts.repeated++;
          else if (t === 'routes' && old.body?.route === '[]') {
            apply(db, owner, r, true);
            counts.added++;
            counts.routes++;
          }
          else if ((t === 'routes' && body.route === '[]') || t === 'device_preferences' || t === 'training_profiles' ||
            t === 'streak_days' || t === 'weekly_rules' || t === 'continuity_days' ||
            (t === 'journey_records' && body.kind === 'setting' && !String(body.id).startsWith('photo:')) ||
            (t === 'xp_transactions' && old.body?.amount === body.amount) ||
            (t === 'wallet_entries' && old.body?.delta === body.delta)) counts.kept++;
          else counts.conflicts++;
          continue;
        }
        if (t === 'strength_records' && (body.kind === 'history' || body.kind === 'active') &&
          db.getFirstSync("SELECT 1 FROM strength_records WHERE owner=? AND id=? AND kind IN ('history','active')", owner, body.id!))
          throw Error('Sessão duplicada');
        apply(db, owner, r, true);
        counts.added++;
        if (t === 'strength_records' && body.kind === 'history') counts.workouts++;
        if (t === 'strength_records' && body.kind === 'template') counts.templates++;
        if (t === 'tracks' && body.day) counts.cardio++;
        if (t === 'routes' && body.route !== '[]') counts.routes++;
        if (t === 'photo_assets' || (t === 'journey_records' && String(body.id).startsWith('photo:'))) counts.photos++;
        if (t === 'journey_records' && body.kind === 'event') counts.events++;
      }
      if (db.getFirstSync(
        'SELECT 1 FROM photo_links l LEFT JOIN photo_assets a ON a.owner=l.owner AND a.id=l.asset WHERE l.owner=? AND a.id IS NULL', owner,
      )) throw Error('Vínculo ausente');
      if (preview) throw rollback;
      if (counts.conflicts) throw Error('Dados divergentes');
    });
  } catch (e) {
    if (e !== rollback) throw e;
  }
  return counts;
}
export function previewBackup(db: DB, owner: string, input: FileData, source: Source = 'file') {
  return recover(db, owner, input, source, true);
}
export function linkLocal(db: DB, owner: string) {
  return recover(db, owner, backup(db, 'demo-local'), 'local', false);
}
export function restoreBackup(db: DB, owner: string, input: FileData, legacy = false) {
  return recover(db, owner, input, legacy ? 'legacy-file' : 'file', false);
}
export function eraseCloudCache(db: DB, owner: string) {
  db.withTransactionSync(() => {
    for (const t of ['cloud_meta', 'cloud_base', 'cloud_queue', 'cloud_conflicts'])
      db.runSync('DELETE FROM ' + t + ' WHERE owner=?', owner);
    // Keep the one-time import consumed without retaining the deleted UUID.
    // Removing the row would let the next user claim the legacy workspace.
    db.runSync('UPDATE cloud_import SET owner=NULL WHERE owner=?', owner);
  });
}
