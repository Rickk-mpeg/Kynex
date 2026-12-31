import { eligible, sports } from '../activity/track.ts';
import type { Result } from '../activity/repository';
import { wallet } from './wallet.ts';
import { continuity } from './continuity.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Workout } from '../strength/model';
import type { JourneyEvent } from './model';
import { dayKey, localZone, sessionDay, shiftDay, weekend } from './dates.ts';
import { streakActivity } from './rewards.ts';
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
  const daily = continuity(db, owner);
  const gamificationEnabled = () =>
    db.getFirstSync<{ payload: string }>(
      "SELECT payload FROM journey_records WHERE owner=? AND kind='setting' AND id='gamification'",
      owner,
    )?.payload !== 'false';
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
    const rules = daily.settings();
    const first = rules.at(-1)?.since;
    // Preserve already scheduled exceptions. New rest annotations never override the weekly policy.
    const protectedDays = calendar.filter(
      (e) =>
        e.kind !== 'workout' &&
        (!first ||
          e.date < first ||
          !e.createdDay ||
          e.createdDay < first ||
          e.id.startsWith('freeze:')),
    );
    const safe = new Set(protectedDays.map((e) => e.date));
    const enabled = !!first && first <= today;
    const prior = enabled
      ? consecutive(new Set([...done].filter((d) => d < first)), safe, first)
      : 0;
    const states = new Map(daily.states().map((d) => [d.day, d]));
    const todayRule = rules.find((r) => r.since <= today);
    const protectedOn = (day: string) => {
      const rule = rules.find((v) => v.since <= day);
      return (
        weekend(day) ||
        safe.has(day) ||
        (!!rule && JSON.parse(rule.days).includes(new Date(day + 'T12:00:00').getDay()))
      );
    };
    const base = states.get(shiftDay(today, -1))?.count ?? prior;
    const count = enabled
      ? done.has(today)
        ? base + 1
        : (states.get(today)?.count ?? base + Number(!!base && protectedOn(today)))
      : consecutive(done, safe, today);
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
      !target || goals[0]?.completed || prompt ? targets(count, previous, prompt) : [];
    return {
      count,
      prior,
      done,
      safe,
      states,
      rules,
      todayRule,
      protectedOn,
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
  function settle(now: number, closed: { day: string; count: number }[] = []) {
    const s = read(now);
    // Capture goals reached while offline, even when a later missed date breaks the streak.
    const timeline = [...closed, { day: s.today, count: s.count }];
    const reachedGoal = s.target && timeline.find((d) => d.count >= s.target);
    if (reachedGoal)
      db.runSync(
        'UPDATE streak_goals SET completed=? WHERE owner=? AND target=? AND completed IS NULL',
        reachedGoal.day,
        owner,
        s.target,
      );
    let next = 30;
    for (const { day, count } of timeline) {
      while (next <= count) {
        db.runSync(
          'INSERT OR IGNORE INTO streak_milestones(owner,target,day) VALUES(?,?,?)',
          owner,
          next,
          day,
        );
        next += 30;
      }
    }
  }
  // Reconstitui apenas o índice derivado. Nenhum bônus ou celebração é reproduzido.
  function repairHistory(now: number) {
    const today = dayKey(now);
    const known = new Set(
      db.getAllSync<{ day: string }>('SELECT day FROM streak_days WHERE owner=?', owner)
        .map((row) => row.day),
    );
    let repaired = false;
    function add(day: string, id: string, zone?: string) {
      if (known.has(day) || day > today || !/^\d{4}-\d\d-\d\d$/.test(day) || shiftDay(day, 0) !== day)
        return;
      db.runSync(
        'INSERT OR IGNORE INTO streak_days(owner,day,source,zone,celebrated) VALUES(?,?,?,?,1)',
        owner, day, id, zone ?? null,
      );
      known.add(day);
      repaired = true;
    }
    for (const row of db.getAllSync<{ id: string; payload: string }>(
      "SELECT id,payload FROM strength_records WHERE owner=? AND kind='history' ORDER BY rowid",
      owner,
    )) {
      let w: Workout;
      try { w = JSON.parse(row.payload) as Workout; } catch { continue; }
      if (!w || w.id !== row.id || !Number.isFinite(w.started) ||
          !Number.isFinite(w.ended) || w.ended === null || w.started > w.ended ||
          w.ended > now || !streakActivity(w)) continue;
      // Keep recorded dates; derive legacy dates from completion and its original zone.
      let day = w.localDate ?? sessionDay(w);
      if (!w.localDate && w.zone) {
        try {
          const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: w.zone, year: 'numeric', month: '2-digit', day: '2-digit',
          }).formatToParts(w.ended);
          day = ['year', 'month', 'day'].map(k => parts.find(p => p.type === k)?.value).join('-');
        } catch { /* Legacy unknown zone: use the same fallback as the history. */ }
      }
      add(day, w.id, w.zone);
    }
    for (const row of db.getAllSync<{ id: string; day: string; summary: string }>(
      'SELECT id,day,summary FROM tracks WHERE owner=? AND day IS NOT NULL AND day<=? ORDER BY rowid',
      owner, today,
    )) {
      if (known.has(row.day)) continue;
      let t: Result;
      try { t = JSON.parse(row.summary) as Result; } catch { continue; }
      if (!t) continue;
      if (
        t.id === row.id && t.status === 'review' && sports.includes(t.sport) &&
        t.valid === true && Number.isFinite(t.ended) && t.started <= t.ended && t.ended <= now &&
        Number.isFinite(t.elapsed) && Number.isFinite(t.meters) && Number.isInteger(t.pointCount) &&
        eligible(t.elapsed, t.meters, t.pointCount)
      ) add(row.day, row.id);
    }
    return repaired;
  }
  function reward(id: string, day: string, at: number, zone: string) {
    const added = db.runSync(
      'INSERT OR IGNORE INTO streak_days(owner,day,source,zone) VALUES(?,?,?,?)',
      owner,
      day,
      id,
      zone,
    ).changes;
    if (added) {
      wallet(db, owner).creditActivity(day, id, at);
      const s = read(at);
      settle(at, s.todayRule ? daily.close(at, s.done, s.safe, s.prior) : []);
    }
    return !!added;
  }
  return {
    read,
    gamificationEnabled,
    setGamification(enabled: boolean) {
      db.runSync(
        "INSERT INTO journey_records VALUES(?,'setting','gamification',?) " +
          'ON CONFLICT(owner,kind,id) DO UPDATE SET payload=excluded.payload',
        owner,
        JSON.stringify(enabled),
      );
    },
    advance(now: number, checkHistory = true) {
      const repaired = checkHistory && repairHistory(now);
      if (!daily.settings().length) {
        if (repaired) settle(now);
        return;
      }
      const s = read(now);
      if (!s.todayRule) return;
      const closed = daily.close(now, s.done, s.safe, s.prior);
      // Avoid a second full read on every foreground timer tick with no day transition.
      if (
        repaired || closed.length ||
        (s.target && s.count >= s.target && !s.goals[0]?.completed) ||
        s.count >= (s.milestones[0]?.target ?? 0) + 30
      )
        settle(now, closed);
    },
    reconcileProtection: settle,
    register(w: Workout) {
      if (!streakActivity(w) || w.ended === null) return false;
      return reward(w.id, sessionDay(w), w.ended, w.zone ?? localZone());
    },
    reward,
    celebrate(id: string, now = Date.now()) {
      const claimed = db.runSync(
        'UPDATE streak_days SET celebrated=1 WHERE owner=? AND day=? AND source=? AND celebrated=0',
        owner,
        dayKey(now),
        id,
      ).changes;
      return !!claimed && gamificationEnabled();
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
          s.rules.some((r) => r.since <= date) ||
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
