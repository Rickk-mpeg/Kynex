import type { ExerciseLog } from './model';
export function formatSets(e: Partial<ExerciseLog>) {
  const groups: { reps: string; load: string; count: number }[] = [];
  const load = (x: unknown) =>
    typeof x === 'string' && /^\d{1,5}([,.]\d{1,3})?$/.test(x)
      ? String(Number(x.replace(',', '.'))).replace('.', ',')
      : '';
  const logs = Array.isArray(e.logs) ? e.logs.filter((l) => l?.done === true) : [];
  const common = logs.every((l) => !l.load) ? load(e.loadRecord?.value) : '';
  for (const l of logs) {
    const reps =
      typeof l.reps === 'string' && /^\d{1,5}$/.test(l.reps) && Number(l.reps) > 0
        ? String(+l.reps)
        : '';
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
