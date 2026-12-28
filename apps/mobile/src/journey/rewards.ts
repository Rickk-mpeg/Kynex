import { replenish } from './freezes.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Workout, ExerciseLog } from '../strength/model';
import type { XpEntry, JourneyEvent } from './model';
import { dayKey, sessionDay, weekKey, weekend, matchesEvent, groupByDay } from './dates.ts';

export function classification(e: ExerciseLog) {
  const count = e.logs.filter((l) => l?.done === true).length;
  const min = Number(e.minimum) || 1,
    planned = Number(e.sets) || 0;
  if (count < min) return 'Incompleto';
  if (!planned || count < planned) return 'Válido';
  return count === planned ? 'Concluído' : 'Adicional';
}
export const validActivity = (w: Workout) =>
  Number.isFinite(w.ended) &&
  !!w.entries?.length &&
  w.entries.every(
    (e) =>
      Array.isArray(e?.logs) &&
      (!e.minimum || (/^\d{1,2}$/.test(e.minimum) && +e.minimum > 0)) &&
      classification(e) !== 'Incompleto',
  );
// A daily record is independent of completing the entire planned workout.
export const streakActivity = (w: Workout) =>
  Number.isFinite(w.ended) &&
  Array.isArray(w.entries) &&
  w.entries.some(
    (e) =>
      Array.isArray(e?.logs) &&
      (!e.minimum || (/^\d{1,2}$/.test(e.minimum) && +e.minimum > 0)) &&
      classification(e) !== 'Incompleto',
  );
export function ledger(db: SQLiteDatabase, owner: string) {
  const give = (
    id: string,
    amount: number,
    reason: string,
    at: number,
    source?: string,
    version = 2,
    day = dayKey(at),
  ) =>
    db.runSync(
      'INSERT INTO xp_transactions(owner,id,amount,reason,at,source,version,day) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(owner,id) DO NOTHING',
      owner,
      id,
      amount,
      reason,
      at,
      source ?? null,
      version,
      day,
    ).changes;
  const entries = () =>
    db.getAllSync<XpEntry>(
      'SELECT id,amount,reason,at,source,version,day FROM xp_transactions WHERE owner=? ORDER BY at DESC,id',
      owner,
    );
  const records = () =>
    db
      .getAllSync<{ payload: string }>(
        "SELECT payload FROM strength_records WHERE owner=? AND kind='history'",
        owner,
      )
      .map((r) => JSON.parse(r.payload) as Workout);
  function reward(id: string, day: string, at: number) {
    if (
      db.runSync(
        "DELETE FROM journey_records WHERE owner=? AND kind='setting' AND id='pendingWelcome'",
        owner,
      ).changes
    )
      give('profile', 100, 'Cadastro concluído', at);

    give('day:' + day, 40, 'Atividade registrada', at, id, 2, day);
    if (
      !db.getFirstSync(
        'SELECT 1 FROM xp_transactions WHERE owner=? AND version=1 AND id LIKE ?',
        owner,
        'day:%',
      )
    )
      give('first', 50, 'Primeiro treino válido', at, id, 2, day);
  }
  return {
    entries,
    onboard: (now: number) => give('profile', 100, 'Cadastro concluído', now),
    legacy: (e: XpEntry) =>
      give(
        e.id.startsWith('workout:') ? 'day:' + e.id.slice(8) : 'legacy:' + e.id,
        e.amount,
        e.reason,
        e.at,
        e.id,
        1,
      ),
    finish(w: Workout) {
      if (w.ended === null || !validActivity(w)) return;
      return reward(w.id, sessionDay(w), w.ended);
    },
    reward,
    rest(event: JourneyEvent, now: number) {
      if (event.kind === 'rest' && event.date === dayKey(now))
        give('day:' + event.date, 40, 'Descanso registrado', now, event.id);
    },
    review(id: string, now = Date.now()) {
      const w = records().find((w) => w.id === id);
      if (
        !w ||
        w.ended === null ||
        w.ended > now ||
        sessionDay(w) !== dayKey(now) ||
        !validActivity(w)
      )
        return 0;
      return give('review:' + sessionDay(w), 10, 'Revisão do treino', now, w.id);
    },
    reviewWeek(now = Date.now()) {
      const week = weekKey(dayKey(now));
      if (
        !entries().some(
          (e) => e.id.startsWith('day:') && e.day && weekKey(e.day) === week && e.at <= now,
        )
      )
        return 0;
      let added = 0;
      db.withTransactionSync(() => {
        added = give('weekly:' + week, 20, 'Revisão semanal', now, week);
        if (added) replenish(db, owner, week);
      });
      return added;
    },
    // Only days planned on or before their local date count. Past weeks settle once.
    reconcile(now = Date.now()) {
      const today = dayKey(now),
        week = weekKey(today);
      const events = db
        .getAllSync<{ payload: string }>(
          "SELECT payload FROM journey_records WHERE owner=? AND kind='event'",
          owner,
        )
        .map((r) => JSON.parse(r.payload) as JourneyEvent);
      const plans = new Map<string, JourneyEvent[]>();
      const recorded = new Set(entries().map((e) => e.id));
      const settled = new Set(
        db
          .getAllSync<{ id: string }>(
            "SELECT id FROM journey_records WHERE owner=? AND kind='setting' AND id LIKE 'settled:%'",
            owner,
          )
          .map((row) => row.id),
      );
      for (const e of events) {
        if (e.date > today || !e.createdDay || e.createdDay > e.date) continue;
        if (e.kind === 'rest' && !recorded.has('day:' + e.date))
          give(
            'day:' + e.date,
            40,
            'Descanso registrado',
            e.date === today ? now : +new Date(e.date + 'T12:00:00'),
            e.id,
            2,
            e.date,
          );
        const key = weekKey(e.date);
        if (key >= week || settled.has('settled:' + key) || recorded.has('routine:' + key))
          continue;
        if (!plans.has(key)) plans.set(key, []);
        plans.get(key)!.push(e);
      }
      if (!plans.size) return;
      // Weekly XP follows the recorded schedule. A paid blocker never buys routine XP.
      const protectedDates = new Set(
        db
          .getAllSync<{ day: string }>(
            "SELECT day FROM continuity_days WHERE owner=? AND state='protected'",
            owner,
          )
          .map((r) => r.day),
      );
      const valid = groupByDay(
        records().filter((w) => validActivity(w) && w.ended! <= now),
        sessionDay,
      );
      const completed = (event: JourneyEvent) =>
        valid.get(event.date)?.some((w) => matchesEvent(w, event)) ?? false;
      for (const [key, items] of plans) {
        db.runSync(
          "INSERT OR IGNORE INTO journey_records(owner,kind,id,payload) VALUES(?,'setting',?,?)",
          owner,
          'settled:' + key,
          JSON.stringify({ at: now }),
        );
        const safe = new Set(items.filter((e) => e.kind !== 'workout').map((e) => e.date));
        const matches = items.every(
          (e) => safe.has(e.date) || protectedDates.has(e.date) || weekend(e.date) || completed(e),
        );
        if (
          matches &&
          items.some(
            (e) => e.kind === 'rest' || (e.kind === 'workout' && !safe.has(e.date) && completed(e)),
          )
        )
          give('routine:' + key, 100, 'Semana respeitada', now, key);
      }
    },
  };
}
