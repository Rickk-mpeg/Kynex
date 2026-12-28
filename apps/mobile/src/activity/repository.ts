import type { SQLiteDatabase } from 'expo-sqlite';
import { dayKey, localZone, sessionDay } from '../journey/dates.ts';
import { ledger, validActivity } from '../journey/rewards.ts';
import { streakStore } from '../journey/streak.ts';
import { seconds, type Workout } from '../strength/model.ts';
import { begin, qualifies, sports, type Sport, type Track } from './track.ts';

type Row = { day: string; summary: string; route: string };
export type Result = Omit<Track, 'points'> & {
  pointCount: number;
  remote?: boolean;
  day: string;
  valid: boolean;
  ended: number;
};
export function tracks(db: SQLiteDatabase, owner: string) {
  function current(): Track | undefined {
    const row = db.getFirstSync<Row>('SELECT * FROM tracks WHERE owner=? AND day IS NULL', owner);
    if (row) return { ...JSON.parse(row.summary), points: JSON.parse(row.route) };
  }
  function history(): Result[] {
    return db
      .getAllSync<Row>(
        'SELECT day,summary FROM tracks WHERE owner=? AND day IS NOT NULL ORDER BY rowid DESC',
        owner,
      )
      .map((r) => ({ ...JSON.parse(r.summary), day: r.day }));
  }
  function checkpoint(t: Track) {
    const { points, ...summary } = t;
    if (
      !db.runSync(
        'INSERT INTO tracks VALUES(?,?,NULL,?,?) ON CONFLICT(owner,id) DO UPDATE SET summary=excluded.summary,route=excluded.route WHERE tracks.day IS NULL',
        owner,
        t.id,
        JSON.stringify(summary),
        JSON.stringify(points),
      ).changes
    )
      throw Error('Atividade já salva.');
  }
  function save(id: string, notes: string) {
    db.withTransactionSync(() => {
      const t = current();
      if (
        !t ||
        t.id !== id ||
        t.status !== 'review' ||
        t.ended === null ||
        t.elapsed < 1000 ||
        !t.points.length
      )
        throw Error('Confira a gravação antes de salvar.');
      const { points, ...summary } = t;
      const day = dayKey(t.ended),
        valid = qualifies(t);
      db.runSync(
        'UPDATE tracks SET day=?,summary=? WHERE owner=? AND id=? AND day IS NULL',
        day,
        JSON.stringify({
          ...summary,
          pointCount: points.length,
          notes: notes.trim().slice(0, 500),
          valid,
        }),
        owner,
        id,
      );
      if (valid) {
        ledger(db, owner).reward(id, day, t.ended);
        streakStore(db, owner).reward(id, day, t.ended, localZone());
      }
    });
  }
  return {
    current,
    history,
    save,
    checkpoint,
    manual(id: string, sport: Sport, ended: number, minutes: string, distance: string) {
      const elapsed = Number(minutes) * 60000;
      const meters = distance ? Math.round(Number(distance.replace(',', '.')) * 1000) : 0;
      if (!sports.includes(sport) || !Number.isSafeInteger(ended) || ended < elapsed ||
          !/^\d{1,4}$/.test(minutes) || elapsed < 60000 || elapsed > 86400000 ||
          (distance && (!/^\d{1,4}([,.]\d{1,3})?$/.test(distance) || meters <= 0)))
        throw Error('Confira a duração e a distância informadas.');
      const { points, ...summary } = begin(id, sport, ended - elapsed);
      const result: Result = {
        ...summary, since: null, status: 'review', last: ended, day: dayKey(ended),
        meters, elapsed, ended, valid: false, pointCount: points.length,
      };
      // A manual summary is always partial. Never synthesize GPS points or award credit.
      db.runSync(
        "INSERT INTO tracks VALUES(?,?,?,?,'[]')",
        owner, id, result.day, JSON.stringify(result),
      );
    },
    route(id: string): Track['points'] {
      const row = db.getFirstSync<Row>(
        'SELECT route FROM tracks WHERE owner=? AND id=? AND day IS NOT NULL',
        owner,
        id,
      );
      return row ? JSON.parse(row.route) : [];
    },
    edit(id: string, notes: string) {
      const row = db.getFirstSync<Row>(
        'SELECT summary FROM tracks WHERE owner=? AND id=? AND day IS NOT NULL',
        owner,
        id,
      );
      if (!row) throw Error('Atividade indisponível');
      db.runSync(
        'UPDATE tracks SET summary=? WHERE owner=? AND id=?',
        JSON.stringify({ ...JSON.parse(row.summary), notes: notes.trim().slice(0, 500) }),
        owner,
        id,
      );
    },
    discard(id: string) {
      db.runSync('DELETE FROM tracks WHERE owner=? AND id=? AND day IS NULL', owner, id);
    },
  };
}
// Immutable view over existing records. Never mirror a completed session into a second ledger.
export function timeline(owner: string, workouts: Workout[], runs: Result[]) {
  const shared = { owner, privacy: 'private' as const, sync: 'local' as const };
  return [
    ...workouts.flatMap((w) =>
      w.ended === null
        ? []
        : [
            {
              ...shared,
              id: w.id,
              type: 'Musculação' as const,
              source: 'manual' as const,
              day: sessionDay(w),
              started: w.started,
              ended: w.ended,
              duration: seconds(w, w.ended).elapsed * 1000,
              valid: validActivity(w),
              workout: w,
            },
          ],
    ),
    ...runs.map((track) => ({
      ...shared,
      id: track.id,
      type: track.sport,
      source: track.pointCount === 0 ? ('manual' as const) : ('gps' as const),
      day: track.day,
      started: track.started,
      ended: track.ended,
      duration: track.elapsed,
      valid: track.valid,
      track,
    })),
  ].sort((a, b) => b.ended - a.ended);
}
