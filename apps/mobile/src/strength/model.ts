import type { SQLiteDatabase } from 'expo-sqlite';

export type Exercise = {
  id: string;
  name: string;
  muscle: string;
  equipment: string;
  instructions: string;
};
export const methods = [
  'Tradicional',
  'Drop Set',
  '3/7',
  'Bi-set',
  'Pirâmide',
  'Personalizado',
] as const;
export type Entry = {
  exercise: Exercise;
  method: string;
  protocol: string;
  rest: string;
  sets: string;
};
export type Template = {
  id: string;
  name: string;
  archived: boolean;
  revision: number;
  entries: Entry[];
};
export type SetLog = { load: string; reps: string; done: boolean };
export type Workout = {
  id: string;
  name: string;
  templateId?: string;
  revision?: number;
  started: number;
  paused: number | null;
  pausedMs: number;
  ended: number | null;
  restUntil: number | null;
  entries: (Entry & { logs: SetLog[] })[];
};
export const blankSet = (): SetLog => ({ load: '', reps: '', done: false });
export function start(id: string, plan: Template, now: number): Workout {
  return {
    id,
    name: plan.name,
    templateId: plan.id,
    revision: plan.revision,
    started: now,
    paused: null,
    pausedMs: 0,
    ended: null,
    restUntil: null,
    entries: plan.entries.map((e) => ({
      ...e,
      logs: Array.from({ length: Number(e.sets) || 1 }, blankSet),
    })),
  };
}
export function validSet(log: SetLog) {
  return (
    (!log.load || /^\d{1,5}([,.]\d{1,3})?$/.test(log.load)) &&
    /^\d{1,5}$/.test(log.reps) &&
    Number(log.reps) > 0
  );
}
export function pause(w: Workout, now: number): Workout {
  if (w.paused === null) return { ...w, paused: now };
  const gap = Math.max(0, now - w.paused);
  return {
    ...w,
    paused: null,
    pausedMs: w.pausedMs + gap,
    restUntil: w.restUntil === null ? null : w.restUntil + gap,
  };
}
export function seconds(w: Workout, now: number) {
  const clock = w.paused ?? w.ended ?? now;
  return {
    elapsed: Math.max(0, Math.floor((clock - w.started - w.pausedMs) / 1000)),
    rest: Math.max(0, Math.ceil(((w.restUntil ?? 0) - clock) / 1000)),
  };
}
export function progress(history: Workout[], id: string) {
  return history.flatMap((w) => {
    const logs = w.entries
      .filter((e) => e.exercise.id === id)
      .flatMap((e) => e.logs.filter((l) => l.done));
    const loads = logs.filter((l) => l.load).map((l) => Number(l.load.replace(',', '.')));
    return logs.length
      ? [
          {
            date: w.started,
            load: loads.length ? Math.max(...loads) : null,
            reps: logs.reduce((n, l) => n + Number(l.reps), 0),
            logs,
          },
        ]
      : [];
  });
}

export function repository(db: SQLiteDatabase, owner: string) {
  function list<T>(kind: string): T[] {
    return db
      .getAllSync<{ payload: string }>(
        `SELECT payload FROM strength_records
      WHERE owner=? AND kind=? AND (id,revision) IN
      (SELECT id,max(revision) FROM strength_records WHERE owner=? AND kind=? GROUP BY id)
      ORDER BY rowid DESC`,
        owner,
        kind,
        owner,
        kind,
      )
      .map((row) => JSON.parse(row.payload));
  }
  function insert(kind: string, item: Exercise | Template | Workout, revision = 1) {
    db.runSync(
      'INSERT INTO strength_records VALUES (?,?,?,?,?)',
      owner,
      kind,
      item.id,
      revision,
      JSON.stringify(item),
    );
  }
  function remove(kind: string, id: string) {
    return db.runSync(
      'DELETE FROM strength_records WHERE owner=? AND kind=? AND id=?',
      owner,
      kind,
      id,
    ).changes;
  }
  return {
    read: () => ({
      templates: list<Template>('template'),
      custom: list<Exercise>('exercise'),
      active: list<Workout>('active')[0],
      history: list<Workout>('history'),
    }),
    save: (t: Template) => insert('template', { ...t, revision: t.revision + 1 }, t.revision + 1),
    deleteTemplate: (id: string) => remove('template', id),
    add: (e: Exercise) => insert('exercise', e),
    begin: (w: Workout) => insert('active', w),
    update(w: Workout) {
      const result = db.runSync(
        "UPDATE strength_records SET payload=? WHERE owner=? AND kind='active' AND id=?",
        JSON.stringify(w),
        owner,
        w.id,
      );
      if (!result.changes) throw new Error('Treino indisponível');
    },
    discard: (id: string) => remove('active', id),
    finish(w: Workout, now: number) {
      const resumed = w.paused === null ? w : pause(w, now);
      const result = {
        ...resumed,
        ended: now,
        restUntil: null,
        entries: w.entries.map((e) => ({ ...e, logs: e.logs.filter((l) => l.done) })),
      };
      if (!result.entries.some((e) => e.logs.length)) throw new Error('Nenhuma série concluída');
      db.withTransactionSync(() => {
        if (!remove('active', w.id)) throw new Error('Treino já encerrado');
        insert('history', result);
      });
      return result;
    },
  };
}
