import type { SQLiteDatabase } from 'expo-sqlite';
import { dayKey, localZone, shiftDay, weekend } from './dates.ts';
import { wallet } from './wallet.ts';
export type Rules = { changeAfter?: number; automatic?: boolean };
export const rules: Rules = { automatic: true, changeAfter: 30 };
type Rule = { since: string; created: string; days: string };
type State = 'activity' | 'protected' | 'freeze' | 'blocker' | 'lost' | 'idle';
type Day = { day: string; state: State; count: number; freezeStart: string | null };
const weekday = (day: string) => new Date(day + 'T12:00:00').getDay();
export function continuity(db: SQLiteDatabase, owner: string, policy = rules) {
  const settings = () =>
    db.getAllSync<Rule>('SELECT * FROM weekly_rules WHERE owner=? ORDER BY since DESC', owner);
  const states = () =>
    db.getAllSync<Day>(
      'SELECT day,state,count,freezeStart FROM continuity_days WHERE owner=? ORDER BY day',
      owner,
    );
  function configure(days: number[], now = Date.now()) {
    if (
      days.length > 2 ||
      new Set(days).size !== days.length ||
      days.some((n) => !Number.isInteger(n) || n < 1 || n > 5)
    )
      throw Error('Invalid weekdays');
    db.withTransactionSync(() => {
      const today = dayKey(now),
        last = settings()[0];
      if (last && (!policy.changeAfter || today < shiftDay(last.created, policy.changeAfter)))
        throw Error('Change unavailable');
      db.runSync(
        'INSERT INTO weekly_rules VALUES(?,?,?,?)',
        owner,
        last ? shiftDay(today, 1) : today,
        JSON.stringify(days),
        today,
      );
    });
  }
  // Call inside a transaction. Only closed dates can spend protection.
  function close(now: number, done: Set<string>, safe: Set<string>, prior: number) {
    const all = settings(),
      first = all.at(-1)?.since;
    const closed: Day[] = [];
    if (!first) return closed;
    const today = dayKey(now);
    const past = states();
    let count = past.at(-1)?.count ?? prior;
    let day = past.length ? shiftDay(past.at(-1)!.day, 1) : first;
    const starts = past.flatMap((d) => (d.freezeStart === d.day ? [d.day] : []));
    let start = starts.at(-1);
    if (start && past.some((d) => d.day > start! && (d.state === 'activity' || d.state === 'lost')))
      start = undefined;
    let covered = start ? past.filter((d) => d.freezeStart === start).length : 0;
    const paid = wallet(db, owner);
    for (; day < today; day = shiftDay(day, 1)) {
      const rule = all.find((r) => r.since <= day)!;
      let state: State = 'idle';
      if (done.has(day)) {
        state = 'activity';
        count++;
        start = undefined;
        covered = 0;
      } else if (safe.has(day) || weekend(day) || JSON.parse(rule.days).includes(weekday(day))) {
        state = 'protected';
        if (count) count++;
      } else if (count) {
        const month = day.slice(0, 7);
        if (
          policy.automatic &&
          !starts.some((d) => d.startsWith(month)) &&
          (!start || covered >= 3)
        ) {
          start = day;
          starts.push(day);
          covered = 0;
        }
        if (policy.automatic && start && covered < 3) {
          state = 'freeze';
          count++;
          covered++;
        } else if (policy.automatic && paid.consume(day, now)) {
          state = 'blocker';
          count++;
        } else {
          state = 'lost';
          count = 0;
          start = undefined;
        }
      }
      closed.push({ day, state, count, freezeStart: state === 'freeze' ? (start ?? null) : null });
      db.runSync(
        'INSERT INTO continuity_days VALUES(?,?,?,?,?,?)',
        owner,
        day,
        state,
        count,
        localZone(),
        state === 'freeze' ? (start ?? null) : null,
      );
    }
    return closed;
  }
  return { settings, configure, states, close };
}
