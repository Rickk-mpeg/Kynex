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
    // Uma segunda instalação pode fechar dias antes de receber atividades offline.
    // Reaproveite o prefixo consistente e refaça só o trecho afetado, na mesma transação.
    const previous = new Map(states().map((item) => [item.day, item]));
    const past: Day[] = [];
    let day = first;
    let count = prior;
    for (; day < today; day = shiftDay(day, 1)) {
      const old = previous.get(day);
      if (!old || (done.has(day) && old.state !== 'activity')) break;
      if (old.state === 'idle' && count > 0) break;
      if (old.state !== 'lost' && old.count !== count + Number(!!count || old.state === 'activity'))
        break;
      count = old.count;
      past.push(old);
    }
    const starts = past.flatMap((d) => (d.freezeStart === d.day ? [d.day] : []));
    let start = starts.at(-1);
    if (start && past.some((d) => d.day > start! && (d.state === 'activity' || d.state === 'lost')))
      start = undefined;
    let covered = start ? past.filter((d) => d.freezeStart === start).length : 0;
    const paid = wallet(db, owner);
    for (; day < today; day = shiftDay(day, 1)) {
      const rule = all.find((r) => r.since <= day)!;
      let state: State = 'idle';
      const old = previous.get(day);
      if (done.has(day) || old?.state === 'activity') {
        state = 'activity';
        count++;
        start = undefined;
        covered = 0;
      } else if (old?.state === 'protected' || safe.has(day) || weekend(day) || JSON.parse(rule.days).includes(weekday(day))) {
        state = 'protected';
        if (count) count++;
      } else if (old?.state === 'blocker' && count) {
        state = 'blocker';
        count++;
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
        } else if (policy.automatic && !old && paid.consume(day, now)) {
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
        `INSERT INTO continuity_days VALUES(?,?,?,?,?,?)
         ON CONFLICT(owner,day) DO UPDATE SET state=excluded.state,
         count=excluded.count,freezeStart=excluded.freezeStart`,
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
