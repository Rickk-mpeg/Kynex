import { confirmed, totalReps } from './formatSets.ts';
import { detachPhoto } from '../photos/cleanup.ts';
import { streakStore } from '../journey/streak.ts';
import { photos } from '../photos/repository.ts';
import { duration, remaining, runRest, reset, type RestState } from './restTimer.ts';
import { dayKey, sessionDay, localZone } from '../journey/dates.ts';
import { ledger } from '../journey/rewards.ts';
import { musclesFor, type Muscles } from '../journey/muscles.ts';
import type { SQLiteDatabase } from 'expo-sqlite';

export type Exercise = {
  modality?: import('./modality').Modality;
  timed?: boolean;
  id: string;
  name: string;
  muscle: string;
  muscles?: Muscles;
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
  minimum?: string;
  plannedSeconds?: string;
  plannedReps?: string;
};
export type Template = {
  standalone?: boolean;
  planId?: string;
  planRevision?: number;
  planName?: string;
  id: string;
  name: string;
  archived: boolean;
  revision: number;
  entries: Entry[];
};
export type SetLog = {
  seconds?: string;
  load: string;
  reps: string;
  done: boolean;
  completedAt?: number;
};
export type ExerciseLog = Entry & {
  logs: SetLog[];
  note?: string;
  closed?: boolean;
  closedAt?: number;
  effort?: 'Leve' | 'Moderado' | 'Intenso';
  loadRecord?: { value: string; at: number };
};
export type RestAlert = { id: string; mode: 'direct' | 'system'; status: 'pending' | 'claimed' };
export type WorkoutAction = (current: Workout) => Workout;
export type Workout = {
  standalone?: boolean;
  planId?: string;
  planRevision?: number;
  planName?: string;
  id: string;
  name: string;
  note?: string;
  templateId?: string;
  eventId?: string;
  revision?: number;
  started: number;
  localDate?: string;
  zone?: string;
  paused: number | null;
  pausedMs: number;
  ended: number | null;
  restUntil: number | null;
  timer?: RestState;
  entries: ExerciseLog[];
  restAlert?: RestAlert;
  backgroundAlerts?: boolean;
  lastCompletion?: { exercise: number; series: number; at: number; id: string };
};
export const blankSet = (): SetLog => ({ load: '', reps: '', done: false });
export function start(id: string, plan: Template, now: number): Workout {
  return {
    id,
    name: plan.name,
    ...(plan.standalone ? { standalone: true } : { templateId: plan.id }),
    ...(plan.planId
      ? { planId: plan.planId, planRevision: plan.planRevision, planName: plan.planName }
      : {}),
    revision: plan.revision,
    started: now,
    paused: null,
    pausedMs: 0,
    ended: null,
    restUntil: null,
    entries: plan.entries.map((e) => ({
      ...e,
      exercise: { ...e.exercise, muscles: musclesFor(e.exercise) },
      logs: Array.from({ length: Number(e.sets) || 1 }, blankSet),
    })),
  };
}
export const validLoad = (load: string) => !load || /^\d{1,5}([,.]\d{1,3})?$/.test(load);
export const validReps = (reps: string) => !reps || (/^\d{1,5}$/.test(reps) && Number(reps) > 0);
export const validSet = (log: SetLog) =>
  validLoad(log.load) && validReps(log.reps) && validReps(log.seconds ?? '');
export function validRepTarget(input = '') {
  const value = input.trim();
  if (!value) return true;
  const range = /^(\d+)\s*(?:-|–|—|a|até)\s*(\d+)$/i.exec(value);
  if (range)
    return validReps(range[1]!) && validReps(range[2]!) && Number(range[1]) <= Number(range[2]);
  // Preserve free-form descriptions used by existing custom methods.
  return !/^[+\-–—.,\s\d]+$/.test(value) || validReps(value);
}
export function validTargets(e: Entry) {
  const valid = (x?: string) => !x || (/^\d{1,2}$/.test(x) && Number(x) > 0);
  return (
    validRepTarget(e.plannedReps) &&
    validReps(e.plannedSeconds ?? '') &&
    valid(e.minimum) &&
    valid(e.sets) &&
    (!e.minimum || !e.sets || Number(e.minimum) <= Number(e.sets))
  );
}
export const maxNoteLength = 1000;
export function noteWorkout(w: Workout, note: string): Workout {
  if (w.ended !== null || note.length > maxNoteLength || note === (w.note ?? '')) return w;
  return { ...w, note: note || undefined };
}
export function noteExercise(w: Workout, index: number, exerciseId: string, note: string): Workout {
  const entry = w.entries[index];
  if (
    w.ended !== null ||
    entry?.exercise.id !== exerciseId ||
    note.length > maxNoteLength ||
    note === (entry.note ?? '')
  ) return w;
  return {
    ...w,
    entries: w.entries.map((e, i) => i === index ? { ...e, note: note || undefined } : e),
  };
}
export function validTemplate(t: Template) {
  return (
    !!t.name.trim() &&
    t.entries.length > 0 &&
    t.entries.every(
      (e) =>
        e.exercise?.id?.trim() &&
        e.exercise.name?.trim() &&
        validTargets(e) &&
        (!e.rest || /^\d{1,4}$/.test(e.rest)) &&
        (e.method !== 'Personalizado' || e.protocol.trim()),
    ) &&
    new Set(t.entries.map((e) => e.exercise.id)).size === t.entries.length
  );
}
export const planCount = (entry: Entry) => Number(entry.sets) || null;
export const currentExercise = (w: Workout) => w.entries.findIndex((e) => !e.closed);
export const nextSeries = (e: ExerciseLog) => {
  const first = e.logs.findIndex((l) => !l.done);
  if (first >= 0) return first;
  return planCount(e) === null ? e.logs.length : -1;
};
export function clearRest(w: Workout): Workout {
  return reset(w);
}
export function pause(w: Workout, now: number): Workout {
  const clean = clearRest(w);
  if (w.paused === null) return { ...clean, paused: now };
  return { ...clean, paused: null, pausedMs: w.pausedMs + Math.max(0, now - w.paused) };
}
export function seconds(w: Workout, now: number) {
  const clock = w.paused ?? w.ended ?? now;
  return {
    elapsed: Math.max(0, Math.floor((clock - w.started - w.pausedMs) / 1000)),
    rest: w.paused !== null || w.ended !== null ? 0 : Math.ceil(remaining(w, clock) / 1000),
  };
}
// The expected exercise and series are captured by the rendered button. Replays are no-ops.
export function completeNext(
  w: Workout,
  exercise: number,
  series: number,
  now: number,
  id: string,
  extra = false,
): Workout {
  const e = w.entries[exercise];
  if (
    !e ||
    w.ended !== null ||
    w.paused !== null ||
    currentExercise(w) !== exercise ||
    series < 0 ||
    (extra ? nextSeries(e) !== -1 || series !== e.logs.length : nextSeries(e) !== series) ||
    seconds(w, now).rest > 0 ||
    (w.lastCompletion && now - w.lastCompletion.at < 350)
  )
    return w;
  const logs = e.logs.slice();
  logs[series] = { ...(logs[series] ?? blankSet()), done: true, completedAt: now };
  return runRest(
    {
      ...w,
      entries: w.entries.map((item, i) => (i === exercise ? { ...item, logs } : item)),
      lastCompletion: { exercise, series, at: now, id },
    },
    now,
    duration(e.rest),
    id,
  );
}
export function undoLast(w: Workout, id: string): Workout {
  const last = w.lastCompletion;
  if (!last || last.id !== id || w.paused !== null || w.ended !== null) return w;
  const e = w.entries[last.exercise];
  if (!e || e.closed || !e.logs[last.series]?.done) return w;
  return {
    ...clearRest(w),
    lastCompletion: undefined,
    entries: w.entries.map((item, i) =>
      i === last.exercise
        ? {
            ...item,
            logs:
              planCount(item) !== null && last.series >= Number(item.sets)
                ? item.logs.slice(0, last.series)
                : item.logs.map((l, j) =>
                    j === last.series ? { ...l, done: false, completedAt: undefined } : l,
                  ),
          }
        : item,
    ),
  };
}
export function closeExercise(w: Workout, index: number, load: string, now: number): Workout {
  const e = w.entries[index];
  if (
    !e ||
    w.paused !== null ||
    w.ended !== null ||
    currentExercise(w) !== index ||
    !validLoad(load) ||
    !e.logs.some((l) => l.done)
  )
    return w;
  return {
    ...w,
    entries: w.entries.map((item, i) =>
      i === index
        ? {
            ...item,
            closed: true,
            closedAt: now,
            loadRecord: load ? { value: load, at: now } : undefined,
          }
        : item,
    ),
  };
}
export function editCompletedLog(
  w: Workout,
  index: number,
  series: number,
  patch: Partial<Pick<SetLog, 'load' | 'reps' | 'seconds'>>,
): Workout {
  const e = w.entries[index];
  const log = e?.logs[series];
  if (!e || !log?.done || w.ended !== null || w.paused !== null || !validSet({ ...log, ...patch }))
    return w;
  return {
    ...w,
    entries: w.entries.map((item, i) =>
      i === index
        ? {
            ...item,
            logs: item.logs.map((l, j) => (j === series ? { ...l, ...patch } : l)),
          }
        : item,
    ),
  };
}
export function claimAlert(w: Workout, id: string): Workout {
  if (
    w.restAlert?.id !== id ||
    w.restAlert.status !== 'pending' ||
    w.paused !== null ||
    w.ended !== null
  )
    return w;
  return { ...w, restAlert: { ...w.restAlert, status: 'claimed' } };
}
export function setEffort(w: Workout, index: number, effort: ExerciseLog['effort']): Workout {
  if (w.paused !== null || w.ended !== null || !w.entries[index]?.logs.some((l) => l.done))
    return w;
  return { ...w, entries: w.entries.map((e, i) => (i === index ? { ...e, effort } : e)) };
}
export function difference(current: string, previous?: string) {
  if (!current || !previous || !validLoad(current) || !validLoad(previous)) return null;
  const delta = Math.round((parseLoad(current) - parseLoad(previous)) * 1000) / 1000;
  return delta === 0
    ? 'Mesma carga'
    : (delta > 0 ? '+' : '') + String(delta).replace('.', ',') + ' kg';
}
const parseLoad = (load: string) => Number(load.replace(',', '.'));
export function latestLoad(history: Workout[], id: string) {
  const records = history.flatMap((w) =>
    w.entries
      .filter((e) => e.exercise.id === id)
      .flatMap((e) => {
        if (e.loadRecord && e.loadRecord.value && validLoad(e.loadRecord.value))
          return [e.loadRecord];
        return e.logs
          .filter((l) => l.done && l.load && validLoad(l.load))
          .reverse()
          .map((l) => ({ value: l.load, at: l.completedAt ?? w.ended ?? w.started }));
      }),
  );
  return records.sort((a, b) => b.at - a.at).at(0);
}
export function progress(history: Workout[], id: string) {
  return history.flatMap((w) => {
    const entries = w.entries.filter((e) => e.exercise.id === id);
    const logs = entries.flatMap(confirmed);
    const loads = [...logs.map((l) => l.load), ...entries.map((e) => e.loadRecord?.value ?? '')]
      .filter((v) => v && validLoad(v))
      .map(parseLoad);
    return logs.length
      ? [
          {
            date: w.ended ?? w.started,
            day: sessionDay(w),
            sessionId: w.id,
            reference: latestLoad([w], id),
            load: loads.length ? Math.max(...loads) : null,
            reps: totalReps(entries),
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
  function discardTarget(kind: 'active' | 'template', id: string) {
    let removed = 0;
    db.withTransactionSync(() => {
      removed = remove(kind, id);
      if (removed) detachPhoto(db, owner, id);
    });
    return removed;
  }
  // The unique current_workout index permits one active session per owner.
  function active(): Workout | undefined {
    const row = db.getFirstSync<{ payload: string }>(
      "SELECT payload FROM strength_records WHERE owner=? AND kind='active'",
      owner,
    );
    return row ? (JSON.parse(row.payload) as Workout) : undefined;
  }
  function write(w: Workout) {
    const result = db.runSync(
      "UPDATE strength_records SET payload=? WHERE owner=? AND kind='active' AND id=?",
      JSON.stringify(w),
      owner,
      w.id,
    );
    if (!result.changes) throw new Error('Treino indisponível');
  }
  const journeyData = () => ({
    history: list<Workout>('history'),
    templates: list<Template>('template'),
  });
  return {
    active,
    journeyData,
    scheduled(eventId: string) {
      const eventRow = db.getFirstSync<{ payload: string }>(
        "SELECT payload FROM journey_records WHERE owner=? AND kind='event' AND id=?",
        owner,
        eventId,
      );
      if (!eventRow) return;
      const { templateId, templateRevision } = JSON.parse(eventRow.payload);
      if (!templateId) return;
      const row = db.getFirstSync<{ payload: string }>(
        "SELECT payload FROM strength_records WHERE owner=? AND id=? AND kind='template' AND (? IS NULL OR revision=?) ORDER BY revision DESC LIMIT 1",
        owner,
        templateId,
        templateRevision ?? null,
        templateRevision ?? null,
      );
      if (row) return JSON.parse(row.payload) as Template;
    },
    read: () => ({
      ...journeyData(),
      custom: list<Exercise>('exercise'),
      active: active(),
    }),
    revisions(id: string): Template[] {
      return db.getAllSync<{ payload: string }>(
        "SELECT payload FROM strength_records WHERE owner=? AND kind='template' AND id=? ORDER BY revision DESC",
        owner,
        id,
      ).map((row) => JSON.parse(row.payload));
    },
    save(t: Template) {
      if (!validTemplate(t)) throw new Error('Metas inválidas');
      insert('template', { ...t, revision: t.revision + 1 }, t.revision + 1);
    },
    deleteTemplate: (id: string) => discardTarget('template', id),
    add(e: Exercise) {
      db.withTransactionSync(() => {
        const m = musclesFor(e);
        insert('exercise', e);
        if (m)
          for (const r of [m.primary, ...m.secondary])
            db.runSync(
              'INSERT INTO exercise_muscles VALUES(?,?,?,?)',
              owner,
              e.id,
              r,
              r === m.primary ? 'primary' : 'secondary',
            );
      });
    },
    begin: (w: Workout) =>
      db.withTransactionSync(() => {
        insert('active', w);
        const images = photos(db, owner);
        if (w.eventId) images.copy(w.eventId, w.id);
      }),
    change(id: string, action: WorkoutAction) {
      let result: Workout | undefined;
      db.withTransactionSync(() => {
        const current = active();
        if (!current || current.id !== id) return;
        result = action(current);
        if (result !== current) write(result);
      });
      return result;
    },
    claimRest(id: string, alertId: string) {
      let result: Workout | undefined;
      db.withTransactionSync(() => {
        const current = active();
        if (!current || current.id !== id) return;
        const next = claimAlert(current, alertId);
        if (next === current) return;
        write(next);
        result = next;
      });
      return result;
    },
    discard: (id: string) => discardTarget('active', id),
    finish(w: Workout, now: number) {
      let result: Workout | undefined;
      db.withTransactionSync(() => {
        const current = active();
        if (!current || current.id !== w.id) throw new Error('Treino já encerrado');
        const resumed = current.paused === null ? current : pause(current, now);
        result = {
          ...clearRest(resumed),
          ended: now,
          localDate: dayKey(now),
          zone: localZone(),
          entries: current.entries.map((e) => ({
            ...e,
            closed: e.logs.some((l) => l.done),
            closedAt: e.closedAt ?? (e.logs.some((l) => l.done) ? now : undefined),
            logs: e.logs.filter((l) => l.done),
          })),
        };
        if (!result.entries.some((e) => e.logs.length)) throw new Error('Nenhuma série concluída');
        if (!remove('active', w.id)) throw new Error('Treino já encerrado');
        insert('history', result);
        ledger(db, owner).finish(result);
        streakStore(db, owner).register(result);
      });
      return result!;
    },
  };
}
