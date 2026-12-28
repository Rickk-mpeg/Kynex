import type { streakStore } from './streak';
import { dayKey, shiftDay, weeklyDates } from './dates.ts';

export type Daily = ReturnType<ReturnType<typeof streakStore>['read']>;
export const statuses = {
  activity: 'Atividade registrada',
  rest: 'Descanso planejado',
  protected: 'Dia protegido',
  freeze: 'Proteção automática',
  blocker: 'Bloqueio usado',
  pending: 'Dia em aberto',
  lost: 'Sequência interrompida',
  idle: 'Sem registro',
  future: 'Dia futuro',
};
export type Status = keyof typeof statuses;

export function dayStatus(d: Daily, day: string): Status {
  const closed = d.states.get(day)?.state;
  if (d.done.has(day) || closed === 'activity') return 'activity';
  if (closed === 'freeze' || closed === 'blocker' || closed === 'lost') return closed;
  if (d.safe.has(day)) {
    return d.protectedDays.some(e => e.date === day && e.kind === 'protected')
      ? 'protected' : 'rest';
  }
  if (closed === 'protected' || d.protectedOn(day)) return 'rest';
  if (day === d.today) return 'pending';
  return day < d.today ? 'idle' : 'future';
}

// Antes da regra semanal, as pausas ligam dias ativos sem incrementar o total.
// Depois dela, os fechamentos persistidos são a fonte de verdade para cada dia.
export function longest(d: Daily) {
  let best = d.count;
  for (const item of d.states.values()) {
    if (item.day <= d.today) best = Math.max(best, item.count);
  }
  const since = d.rules.at(-1)?.since;
  const legacy = [...d.done].filter(day => !since || day < since).sort();
  let count = 0;
  let previous = '';
  for (const day of legacy) {
    if (previous) {
      let next = shiftDay(previous, 1);
      while (next < day && d.protectedOn(next)) next = shiftDay(next, 1);
      if (next !== day) count = 0;
    }
    best = Math.max(best, ++count);
    previous = day;
  }
  return best;
}

export function calendarRows(today: string, monthOffset?: number) {
  const start = new Date(today + 'T12:00:00');
  if (monthOffset == null) return [weeklyDates(start).map(dayKey)];
  start.setDate(1);
  start.setMonth(start.getMonth() + monthOffset);
  const month = start.getMonth();
  const rows: string[][] = [];
  do {
    rows.push(weeklyDates(start).map(dayKey));
    start.setDate(start.getDate() + 7 - (start.getDay() + 6) % 7);
  } while (start.getMonth() === month);
  return rows;
}
