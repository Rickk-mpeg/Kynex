import { confirmed } from './formatSets.ts';
import { validLoad, validReps, type Workout, type Exercise, currentExercise } from './model.ts';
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
    confirmed(e).length ||
    e.method !== 'Tradicional' ||
    e.protocol ||
    w.paused !== null ||
    w.ended !== null
  )
    return [];
  const m = metadata(e.exercise);
  return catalog.filter(
    (x) =>
      m.variations.includes(x.id) &&
      metadata(x).group === m.group &&
      compatible(x, p) &&
      !w.entries.some((i) => i.exercise.id === x.id),
  );
}
export function substitute(w: Workout, p: Preferences, index: number, old: string, next: Exercise) {
  const exercise = alternatives(w, p).find((x) => x.id === next.id);
  if (!exercise || currentExercise(w) !== index || w.entries[index]?.exercise.id !== old) return w;
  return { ...w, entries: w.entries.map((e, i) => (i === index ? { ...e, exercise } : e)) };
}
