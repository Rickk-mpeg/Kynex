import { z } from 'zod';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { SupabaseClient } from '@supabase/supabase-js';
import { repository, validLoad, validReps, type Workout } from '../strength/model.ts';
import { modalities } from '../strength/modality.ts';
import { regions } from '../journey/muscles.ts';
import { ledger } from '../journey/rewards.ts';
import { streakStore } from '../journey/streak.ts';
import { localZone } from '../journey/dates.ts';
import { eligible, sports, begin } from './track.ts';
import { timeline, tracks } from './repository.ts';

const text = z.string().max(1000),
  stamp = z.int().min(0).max(8640000000000000);
const base = z.object({ id: z.uuid(), day: z.iso.date(), started: stamp, ended: stamp });
const entry = z.object({
  exercise: z.object({
    id: text,
    name: text,
    muscle: text,
    equipment: text,
    modality: z.enum(modalities).optional(),
    timed: z.boolean().optional(),
    muscles: z
      .object({ primary: z.enum(regions), secondary: z.array(z.enum(regions)).max(16) })
      .optional(),
  }),
  method: text,
  rest: text,
  sets: text,
  minimum: text.optional(),
  effort: z.enum(['Leve', 'Moderado', 'Intenso']).optional(),
  logs: z
    .array(
      z.object({
        done: z.literal(true),
        reps: text.refine(validReps),
        seconds: text.refine(validReps).optional(),
        load: text.refine(validLoad),
        completedAt: stamp.optional(),
      }),
    )
    .max(500),
  loadRecord: z.object({ value: text.refine(validLoad), at: stamp }).optional(),
});
const schema = z
  .union([
    base.extend({
      type: z.literal('Musculação'),
      name: text,
      pausedMs: stamp,
      entries: z.array(entry).min(1).max(200),
      templateId: text.optional(),
      planId: text.optional(),
      revision: z.int().optional(),
      planRevision: z.int().optional(),
    }),
    base.extend({
      type: z.enum(sports),
      meters: z.number().nonnegative(),
      climb: z.number().nonnegative(),
      elapsed: stamp,
      pointCount: z.int().nonnegative(),
    }),
  ])
  .refine(
    (v) =>
      v.ended >= v.started &&
      v.ended <= Date.now() + 300000 &&
      ('elapsed' in v ? v.elapsed : v.pausedMs) <= v.ended - v.started,
  );

export function snapshots(db: SQLiteDatabase, owner: string) {
  const rows = timeline(
    owner,
    repository(db, owner).journeyData().history,
    tracks(db, owner).history(),
  );
  return rows.map((a) => {
    const record =
      'workout' in a ? { ...a.workout, day: a.day, type: a.type } : { ...a.track, type: a.type };
    return schema.parse(record);
  });
}
type Snapshot = z.infer<typeof schema>;
function restore(db: SQLiteDatabase, owner: string, item: Snapshot) {
  const { id, day, ended, started } = item;
  if (item.type === 'Musculação') {
    const w: Workout = {
      ...item,
      localDate: day,
      restUntil: null,
      paused: null,
      entries: item.entries.map((e) => ({
        ...e,
        protocol: '',
        closed: true,
        exercise: { ...e.exercise, instructions: '' },
      })),
    };
    db.runSync(
      "INSERT INTO strength_records VALUES(?,'history',?,1,?)",
      owner,
      id,
      JSON.stringify(w),
    );
    ledger(db, owner).finish(w);
    streakStore(db, owner).register(w);
  } else {
    const { points, ...base } = begin(id, item.type, started);
    const valid = eligible(item.elapsed, item.meters, item.pointCount);
    db.runSync(
      "INSERT INTO tracks VALUES(?,?,?,?,'[]')",
      owner,
      id,
      day,
      JSON.stringify({
        ...base,
        ...item,
        status: 'review',
        since: null,
        last: ended,
        valid,
        remote: true,
      }),
    );
    if (valid) {
      ledger(db, owner).reward(id, day, ended);
      streakStore(db, owner).reward(id, day, ended, localZone());
    }
  }
}
// Append-only exchange. Fail closed on an ID conflict, before replacing any local data.
async function inspectArchive(db: SQLiteDatabase, owner: string, client: SupabaseClient) {
  const identity = await client.auth.getUser();
  if (identity.error || identity.data.user?.id !== owner) throw Error('Conta diferente.');
  const local = snapshots(db, owner);
  const byId = new Map(local.map((a) => [a.id, a]));
  const incoming: Snapshot[] = [];
  const known = new Set<string>();
  let cursor = '';
  for (;;) {
    let query = client
      .from('activity_archive')
      .select('owner,id,payload')
      .eq('owner', owner)
      .order('id')
      .limit(100);
    if (cursor) query = query.gt('id', cursor);
    const { data, error } = await query;
    if (error || !data) throw Error('Falha ao ler o histórico.');
    if (!data.length) break;
    for (const row of data) {
      const a = schema.parse(row.payload);
      if (row.owner !== owner || row.id !== a.id || known.has(a.id))
        throw Error('Histórico inválido.');
      const old = byId.get(a.id);
      if (old && JSON.stringify(old) !== JSON.stringify(a))
        throw Error('Há versões diferentes do mesmo registro.');
      if (!old) incoming.push(a);
      known.add(a.id);
      cursor = a.id;
    }
  }
  const outgoing = local.filter((a) => !known.has(a.id));
  return { incoming, outgoing };
}

function applyArchive(db: SQLiteDatabase, owner: string, incoming: Snapshot[]) {
  db.withTransactionSync(() => {
    for (const item of incoming.sort((a, b) => a.ended - b.ended)) {
      if (db.getFirstSync("SELECT 1 FROM strength_records WHERE owner=? AND id=? AND kind IN ('history','active')", owner, item.id) ||
          db.getFirstSync('SELECT 1 FROM tracks WHERE owner=? AND id=?', owner, item.id))
        throw Error('Atividade já existente');
      restore(db, owner, item);
    }
  });
}

// This recovery path never posts local data to the historical archive.
export async function previewArchive(db: SQLiteDatabase, owner: string, client: SupabaseClient) {
  const { incoming } = await inspectArchive(db, owner, client);
  return {
    workouts: incoming.filter(r => r.type === 'Musculação').length,
    cardio: incoming.filter(r => r.type !== 'Musculação').length,
    async restore(active: () => boolean) {
      const { data, error } = await client.auth.getUser();
      if (error || data.user?.id !== owner || !active()) throw Error('Sessão alterada');
      applyArchive(db, owner, incoming);
      return incoming.length;
    },
  };
}

export async function exchange(db: SQLiteDatabase, owner: string, client: SupabaseClient) {
  const { incoming, outgoing } = await inspectArchive(db, owner, client);
  for (let i = 0; i < outgoing.length; i += 20) {
    const { error } = await client
      .from('activity_archive')
      .insert(outgoing.slice(i, i + 20).map((payload) => ({ id: payload.id, owner, payload })));
    if (error) throw Error('Falha no envio. Repita a sincronização.');
  }
  applyArchive(db, owner, incoming);
  return { sent: outgoing.length, received: incoming.length };
}
