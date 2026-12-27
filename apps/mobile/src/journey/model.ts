import { detachPhoto } from '../photos/cleanup.ts';
import { photos } from '../photos/repository.ts';
import { consecutive, streakStore } from './streak.ts';
import { dayKey, sessionDay } from './dates.ts';
import { ledger, validActivity } from './rewards.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Workout } from '../strength/model';
export { dayKey, weeklyDates, sessionDay } from './dates.ts';

export type JourneyEvent = {
  planId?: string;
  planRevision?: number;
  templateRevision?: number;
  id: string;
  date: string;
  title: string;
  kind: 'workout' | 'rest' | 'protected';
  templateId?: string;
  recurring?: boolean;
  originalDate?: string;
  createdDay?: string;
};
export type XpEntry = {
  id: string;
  at: number;
  amount: number;
  reason: string;
  day?: string;
  source?: string | null;
  version?: number;
};
export const levelFor = (xp: number) => {
  let level = 1,
    spent = 0,
    need = 100;
  while (xp >= spent + need) {
    spent += need;
    level++;
    need = 100 + 50 * (level - 1);
  }
  return {
    level,
    current: xp - spent,
    need,
    title:
      level >= 50
        ? 'Lendário'
        : level >= 35
          ? 'Veterano'
          : level >= 20
            ? 'Evolução'
            : level >= 10
              ? 'Dedicado'
              : level >= 5
                ? 'Explorador'
                : 'Iniciante',
  };
};
export function journeyRepository(db: SQLiteDatabase, owner: string) {
  const list = <T>(kind: string) =>
    db
      .getAllSync<{ payload: string }>(
        'SELECT payload FROM journey_records WHERE owner=? AND kind=? ORDER BY rowid DESC',
        owner,
        kind,
      )
      .map((r) => JSON.parse(r.payload) as T);
  const put = (kind: string, id: string, value: unknown) =>
    db.runSync(
      'INSERT OR REPLACE INTO journey_records(owner,kind,id,payload) VALUES(?,?,?,?)',
      owner,
      kind,
      id,
      JSON.stringify(value),
    );
  return {
    photo: photos(db, owner).uri,
    // Compatibility adapter for legacy data-URI imports. New writes use the file service.
    setPhoto: (id: string, uri: string | null) =>
      uri
        ? db.runSync(
            'INSERT OR REPLACE INTO journey_records VALUES(?,?,?,?)',
            owner,
            'setting',
            'photo:' + id,
            uri,
          )
        : db.runSync(
            'DELETE FROM journey_records WHERE owner=? AND kind=? AND id=?',
            owner,
            'setting',
            'photo:' + id,
          ),
    events: () => list<JourneyEvent>('event'),
    xp: ledger(db, owner).entries,
    saveEvent(event: JourneyEvent, now = Date.now()) {
      const createdDay = dayKey(now);
      const duplicate = list<JourneyEvent>('event').some(
        (e) =>
          e.id !== event.id &&
          e.date === event.date &&
          e.kind === event.kind &&
          e.title === event.title &&
          e.templateId === event.templateId,
      );
      if (duplicate) return;
      put('event', event.id, { ...event, createdDay });

      ledger(db, owner).rest(event, now);
      if (event.kind !== 'workout' && event.date < createdDay)
        streakStore(db, owner).reconcileProtection(now);
    },
    move(id: string, date: string, now = Date.now()) {
      db.withTransactionSync(() => {
        const events = list<JourneyEvent>('event');
        const event = events.find((e) => e.id === id);
        const today = dayKey(now);
        if (
          !event ||
          event.kind !== 'workout' ||
          event.date < today ||
          date < today ||
          dayKey(new Date(date + 'T12:00:00')) !== date
        )
          throw Error('Data indisponível.');
        if (events.some((e) => e.id !== id && e.date === date && e.templateId === event.templateId))
          throw Error('Já existe esta ficha na data.');
        const used = db
          .getAllSync<{ payload: string }>(
            "SELECT payload FROM strength_records WHERE owner=? AND kind IN ('active','history')",
            owner,
          )
          .some((row) => JSON.parse(row.payload).eventId === id);
        if (used) throw Error('Treino já iniciado.');
        put('event', id, { ...event, originalDate: event.originalDate ?? event.date, date });
      });
    },
    deleteEvent(id: string) {
      if (id.startsWith('freeze:')) return;
      db.withTransactionSync(() => {
        const removed = db.runSync(
          "DELETE FROM journey_records WHERE owner=? AND kind='event' AND id=?",
          owner,
          id,
        );
        if (removed.changes) {
          detachPhoto(db, owner, id);
          // Do not silently regenerate a manually removed occurrence on a plan edit.
          if (id.startsWith('plan:')) put('setting', 'omitted:' + id, true);
        }
      });
    },
  };
}
export function derivedXp(history: Workout[], stored: XpEntry[]) {
  const entries = new Map(stored.filter((e) => !e.id.startsWith('workout:')).map((e) => [e.id, e]));
  const seen = new Set<string>();
  for (const w of history) {
    if (w.ended === null || w.localDate || seen.has(w.id)) continue;
    seen.add(w.id);
    const id = 'workout:' + dayKey(w.ended);
    if (!entries.has(id))
      entries.set(id, {
        id,
        at: w.ended,
        amount: 40,
        reason: 'Dia com treino',
      });
  }
  const sorted = [...entries.values()].sort((a, b) => b.at - a.at);
  return { total: sorted.reduce((n, e) => n + e.amount, 0), entries: sorted };
}
export function streak(history: Workout[], events: JourneyEvent[], now = new Date()) {
  const today = dayKey(now);
  const done = new Set(
    history.flatMap((w) =>
      w.ended !== null && w.ended <= +now && validActivity(w) ? [sessionDay(w)] : [],
    ),
  );
  const safe = new Set(events.filter((e) => e.kind !== 'workout').map((e) => e.date));
  return consecutive(done, safe, today);
}
