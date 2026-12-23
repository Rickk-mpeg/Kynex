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

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export function shiftDay(key: string, delta: number) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  return dayKey(d);
}
export const weekend = (key: string) => [0, 6].includes(new Date(key + 'T12:00:00').getDay());
