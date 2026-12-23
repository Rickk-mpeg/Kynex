import type { Workout, ExerciseLog } from '../strength/model';
import { dayKey, sessionDay } from './dates.ts';
import { regions, musclesFor, type Region } from './muscles.ts';

type Hit = {
  name: string;
  at: number;
  day: string;
  count: number;
  role: 'Principal' | 'Secundário';
  effort?: ExerciseLog['effort'];
  until: number;
};
export type Status = 'Hoje' | 'Em recuperação' | 'Janela transcorrida' | 'Sem registro';
export type RegionState = { status: Status; hits: Hit[] };
const hour = 3600000;
// Visual bookkeeping, not a physiological model. Overlapping records extend the display window.
export function recovery(history: Workout[], now = Date.now()) {
  const data = Object.fromEntries(
    regions.map((r) => [r, { status: 'Sem registro', hits: [] as Hit[] }]),
  ) as Record<Region, RegionState>;
  const seen = new Set<string>();
  for (const w of history) {
    if (w.ended === null || w.ended > now || seen.has(w.id)) continue;
    seen.add(w.id);
    for (const e of w.entries) {
      const m = musclesFor(e.exercise),
        count = e.logs.filter((l) => l.done).length;
      if (!m || !count) continue;
      for (const r of new Set([m.primary, ...m.secondary])) {
        if (!data[r]) continue;
        const main = r === m.primary;
        const hours =
          (main ? 36 : 24) +
          (e.effort === 'Intenso' ? 12 : e.effort === 'Leve' ? -6 : 0) +
          Math.min(6, (count - 1) * 2);
        data[r].hits.push({
          name: e.exercise.name,
          at: w.ended,
          day: sessionDay(w),
          count,
          role: main ? 'Principal' : 'Secundário',
          effort: e.effort,
          until: w.ended + hours * hour,
        });
      }
    }
  }
  for (const region of regions) {
    const s = data[region];
    s.hits.sort((a, b) => b.at - a.at);
    if (!s.hits.length) continue;
    const active = s.hits.filter((h) => h.until > now);
    const recent = s.hits.filter((h) => now - h.at <= 72 * hour);
    const overlap = Math.min(12, Math.max(0, recent.length - 1) * 4) * hour;
    s.status = s.hits.some((h) => h.day === dayKey(now))
      ? 'Hoje'
      : active.length || recent.some((h) => h.until + overlap > now)
        ? 'Em recuperação'
        : 'Janela transcorrida';
  }
  return data;
}
