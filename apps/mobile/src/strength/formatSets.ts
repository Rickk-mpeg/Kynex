import type { ExerciseLog } from './model';
export function confirmed(e: Partial<ExerciseLog>) {
  return Array.isArray(e.logs) ? e.logs.filter((l) => l?.done === true) : [];
}
function recordedReps(reps: unknown) {
  return typeof reps === 'string' && /^\d{1,5}$/.test(reps) && Number(reps) > 0
    ? String(Number(reps))
    : '';
}
export function totalReps(entries: Partial<ExerciseLog>[]) {
  const reps = entries.flatMap(confirmed).map((l) => recordedReps(l.reps));
  return reps.length && reps.every(Boolean) ? reps.reduce((n, r) => n + Number(r), 0) : null;
}
export function formatSets(e: Partial<ExerciseLog>) {
  const groups: { reps: string; load: string; count: number }[] = [];
  const load = (x: unknown) =>
    typeof x === 'string' && /^\d{1,5}([,.]\d{1,3})?$/.test(x)
      ? String(Number(x.replace(',', '.'))).replace('.', ',')
      : '';
  const logs = confirmed(e);
  const common = logs.every((l) => !l.load) ? load(e.loadRecord?.value) : '';
  for (const l of logs) {
    const seconds = recordedReps(l.seconds);
    const reps = seconds ? seconds + ' s' : recordedReps(l.reps);
    const kg = load(l.load) || common,
      prev = groups.at(-1);
    if (prev && prev.load === kg && prev.reps === reps) prev.count++;
    else groups.push({ reps, load: kg, count: 1 });
  }
  return (
    groups
      .map(
        ({ count, reps, load }) =>
          String(count) +
          (reps ? 'x' + reps : count === 1 ? ' série' : ' séries') +
          (load ? ' · ' + load + ' kg' : ''),
      )
      .join(' · ') || 'Sem séries'
  );
}
