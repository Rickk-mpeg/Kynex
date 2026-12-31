import { confirmed } from './formatSets.ts';
import { validLoad, validReps, type Workout, type Exercise, currentExercise, nextSeries, planCount, blankSet } from './model.ts';
import { metadata } from '../personal/metadata.ts';
import { compatible } from '../personal/generator.ts';
import { catalog } from './catalog.ts';
import type { Preferences } from '../personal/profile';
export function volume(w: Workout) {
  let kg = 0,
    known = 0,
    total = 0;
  for (const e of w.entries) {
    const logs = confirmed(e);
    const fallback = logs.every((l) => !l.load) ? e.loadRecord?.value : undefined;
    for (const l of logs) {
      total++;
      const load = l.load || fallback;
      if (!load || !validLoad(load) || !l.reps || !validReps(l.reps) || l.seconds) continue;
      kg += Number(load.replace(',', '.')) * Number(l.reps);
      known++;
    }
  }
  return { kg: Math.round(kg * 1000) / 1000, known, total };
}
export function alternatives(w: Workout, p: Preferences) {
  const e = w.entries[currentExercise(w)];
  if (
    !e ||
    nextSeries(e) === -1 ||
    (e.note && !confirmed(e).length) ||
    e.method !== 'Tradicional' ||
    e.protocol ||
    w.paused !== null ||
    w.ended !== null
  )
    return [];
  const m = metadata(e.exercise);
  return catalog.filter(
    (x) =>
      x.id !== 'biceps_cable' &&
      m.variations.includes(x.id) &&
      metadata(x).group === m.group &&
      compatible(x, p) &&
      !w.entries.some((i) => i.exercise.id === x.id),
  );
}
export function substitute(w: Workout, p: Preferences, index: number, old: string, next: Exercise, now = Date.now()) {
  const exercise = alternatives(w, p).find((x) => x.id === next.id);
  const entry = w.entries[index];
  if (!exercise || currentExercise(w) !== index || entry?.exercise.id !== old) return w;
  const completed = confirmed(entry);
  if (!completed.length) {
    return { ...w, entries: w.entries.map((e, i) => (i === index ? { ...e, exercise, logs: e.logs.map(blankSet) } : e)) };
  }

  const planned = planCount(entry);
  const minimum = Number(entry.minimum) || 0;
  const previous = {
    ...entry,
    sets: planned === null ? '' : String(completed.length),
    minimum: minimum ? String(Math.min(minimum, completed.length)) : undefined,
    closed: true,
    closedAt: now,
    logs: completed,
  };
  const replacement = {
    exercise,
    method: entry.method,
    protocol: entry.protocol,
    rest: entry.rest,
    sets: planned === null ? '' : String(planned - completed.length),
    minimum: minimum > completed.length ? String(minimum - completed.length) : undefined,
    plannedSeconds: entry.plannedSeconds,
    plannedReps: entry.plannedReps,
    logs: entry.logs.filter((log) => !log.done).map(blankSet),
  };
  return {
    ...w,
    entries: [...w.entries.slice(0, index), previous, replacement, ...w.entries.slice(index + 1)],
  };
}
