import type { Workout } from '../strength/model';
export function dayKey(time: number | Date) {
  const d = new Date(time);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export const sessionDay = (w: Workout) => w.localDate ?? dayKey(w.ended ?? w.started);
export function weeklyDates(date: Date) {
  return Array.from(
    { length: 7 },
    (_, i) =>
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() - ((date.getDay() + 6) % 7) + i,
        12,
      ),
  );
}
export const weekKey = (date: string) => dayKey(weeklyDates(new Date(date + 'T12:00:00'))[0]!);
