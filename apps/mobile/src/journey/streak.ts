import type { SQLiteDatabase } from 'expo-sqlite';
import type { Workout } from '../strength/model';
import type { JourneyEvent } from './model';
import { dayKey, localZone, sessionDay, shiftDay, weekend } from './dates.ts';
import { validActivity } from './rewards.ts';
import { available } from './freezes.ts';
import { targets, goalProgress } from './streakGoals.ts';

export function consecutive(done: Set<string>, safe: Set<string>, today: string) {
  let count = 0,
    d = today;
  if (!done.size) return 0;
  let first = today;
  for (const date of done) if (date < first) first = date;
  while (d >= first) {
    if (done.has(d)) count++;
    else if (d !== today && !safe.has(d) && !weekend(d)) break;
    d = shiftDay(d, -1);
  }
  return count;
}
type Goal = { target: number; completed: string | null };
type Milestone = { target: number; day: string; ack: number };
export function streakStore(db: SQLiteDatabase, owner: string) {
  const events = () =>
    db
      .getAllSync<{ payload: string }>(
        "SELECT payload FROM journey_records WHERE owner=? AND kind='event'",
        owner,
      )
      .map((r) => JSON.parse(r.payload) as JourneyEvent);
  function read(now = Date.now(), calendar = events()) {
    const today = dayKey(now);
    const days = db.getAllSync<{ day: string }>(
      'SELECT day FROM streak_days WHERE owner=? AND day<=? ORDER BY day DESC',
      owner,
      today,
    );
    const done = new Set(days.map((d) => d.day));
    const protectedDays = calendar.filter((e) => e.kind !== 'workout');
    const safe = new Set(protectedDays.map((e) => e.date));
    const count = consecutive(done, safe, today);
    const goals = db.getAllSync<Goal>(
      'SELECT target,completed FROM streak_goals WHERE owner=? ORDER BY selected DESC,rowid DESC',
      owner,
    );
    const milestones = db.getAllSync<Milestone>(
      'SELECT * FROM streak_milestones WHERE owner=? ORDER BY target DESC',
      owner,
    );
    const previous = Math.max(0, ...goals.filter((g) => g.completed).map((g) => g.target));
    const target = goals[0]?.target ?? 0;
    const prompt = milestones.find((m) => !m.ack)?.target ?? 0;
    const options =
      (!target || goals[0]?.completed || prompt) && days.length
        ? targets(count, previous, prompt)
        : [];
    return {
      count,
      today,
      total: done.size,
      active: done.has(today),
      goals,
      milestones,
      target,
      options,
      protectedDays,
      freezes: available(db, owner),
      ...goalProgress(count, target),
    };
  }
  function settle(now: number) {
    const s = read(now);
    if (s.target && s.count >= s.target)
      db.runSync(
        'UPDATE streak_goals SET completed=? WHERE owner=? AND target=? AND completed IS NULL',
        s.today,
        owner,
        s.target,
      );
    // A confirmed freeze can reconnect several days at once.
    for (let reached = 30; reached <= s.count; reached += 30)
      db.runSync(
        'INSERT OR IGNORE INTO streak_milestones(owner,target,day) VALUES(?,?,?)',
        owner,
        reached,
        s.today,
      );
  }
  return {
    read,
    reconcileProtection: settle,
    register(w: Workout) {
      if (!validActivity(w) || w.ended === null) return false;
      const added = db.runSync(
        'INSERT OR IGNORE INTO streak_days(owner,day,source,zone) VALUES(?,?,?,?)',
        owner,
        sessionDay(w),
        w.id,
        w.zone ?? localZone(),
      ).changes;
      if (added) settle(w.ended);
      return !!added;
    },
    celebrate(id: string, now = Date.now()) {
      return !!db.runSync(
        'UPDATE streak_days SET celebrated=1 WHERE owner=? AND day=? AND source=? AND celebrated=0',
        owner,
        dayKey(now),
        id,
      ).changes;
    },
    select(target: number, now = Date.now()) {
      db.withTransactionSync(() => {
        const s = read(now);
        if (!s.options.includes(target)) throw Error('Invalid goal');
        db.runSync(
          'INSERT INTO streak_goals VALUES(?,?,?,NULL) ON CONFLICT(owner,target) DO UPDATE SET selected=excluded.selected WHERE completed IS NULL',
          owner,
          target,
          now,
        );
        db.runSync('UPDATE streak_milestones SET ack=1 WHERE owner=?', owner);
      });
    },
    protect(date: string, now = Date.now()) {
      let used = false;
      db.withTransactionSync(() => {
        const s = read(now);
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          shiftDay(date, 0) !== date ||
          date >= s.today ||
          weekend(date) ||
          s.freezes < 1 ||
          s.protectedDays.some((e) => e.date === date) ||
          db.getFirstSync('SELECT 1 FROM streak_days WHERE owner=? AND day=?', owner, date)
        )
          return;
        const id = 'freeze:' + date;
        if (
          !db.runSync('INSERT OR IGNORE INTO freeze_transactions VALUES(?,?,-1,?)', owner, id, date)
            .changes
        )
          return;
        db.runSync(
          "INSERT INTO journey_records VALUES(?,'event',?,?)",
          owner,
          id,
          JSON.stringify({
            id,
            date,
            kind: 'protected',
            title: 'Protegido · Bloqueio de ofensiva',
            createdDay: s.today,
          }),
        );
        settle(now);
        used = true;
      });
      return used;
    },
  };
}
