import type { SQLiteDatabase } from "expo-sqlite";
import type { Workout } from "../strength/model";

export type JourneyEvent = {
  id: string;
  date: string;
  title: string;
  kind: "workout" | "rest" | "protected";
  templateId?: string;
  recurring?: boolean;
};
export type XpEntry = {
  id: string;
  at: number;
  amount: number;
  reason: string;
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
        ? "Lendário"
        : level >= 35
          ? "Veterano"
          : level >= 20
            ? "Evolução"
            : level >= 10
              ? "Dedicado"
              : level >= 5
                ? "Explorador"
                : "Iniciante",
  };
};
export const dayKey = (time: number | Date) => {
  const d = time instanceof Date ? time : new Date(time);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export function journeyRepository(db: SQLiteDatabase, owner: string) {
  const list = <T>(kind: string) =>
    db
      .getAllSync<{ payload: string }>(
        "SELECT payload FROM journey_records WHERE owner=? AND kind=? ORDER BY rowid DESC",
        owner,
        kind,
      )
      .map((r) => JSON.parse(r.payload) as T);
  const put = (kind: string, id: string, value: unknown) =>
    db.runSync(
      "INSERT OR REPLACE INTO journey_records(owner,kind,id,payload) VALUES(?,?,?,?)",
      owner,
      kind,
      id,
      JSON.stringify(value),
    );
  return {
    photo: (id: string) =>
      db.getFirstSync<{ payload: string }>(
        "SELECT payload FROM journey_records WHERE owner=? AND kind='setting' AND id=?",
        owner,
        "photo:" + id,
      )?.payload,
    setPhoto: (id: string, uri: string | null) =>
      uri
        ? db.runSync(
            "INSERT OR REPLACE INTO journey_records VALUES(?,?,?,?)",
            owner,
            "setting",
            "photo:" + id,
            uri,
          )
        : db.runSync(
            "DELETE FROM journey_records WHERE owner=? AND kind=? AND id=?",
            owner,
            "setting",
            "photo:" + id,
          ),
    events: () => list<JourneyEvent>("event"),
    xp: () => list<XpEntry>("xp"),
    saveEvent: (event: JourneyEvent) => put("event", event.id, event),
    deleteEvent: (id: string) =>
      db.runSync(
        "DELETE FROM journey_records WHERE owner=? AND kind=? AND id=?",
        owner,
        "event",
        id,
      ),
    addXp(entry: XpEntry) {
      put("xp", entry.id, entry);
    },
  };
}
export function derivedXp(history: Workout[], stored: XpEntry[]) {
  const entries = new Map(
    stored.filter((e) => !e.id.startsWith("workout:")).map((e) => [e.id, e]),
  );
  const seen = new Set<string>();
  for (const w of history) {
    if (w.ended === null || seen.has(w.id)) continue;
    seen.add(w.id);
    const id = "workout:" + dayKey(w.ended);
    if (!entries.has(id))
      entries.set(id, {
        id,
        at: w.ended,
        amount: 40,
        reason: "Dia com treino",
      });
  }
  const sorted = [...entries.values()].sort((a, b) => b.at - a.at);
  return { total: sorted.reduce((n, e) => n + e.amount, 0), entries: sorted };
}
export function streak(
  history: Workout[],
  events: JourneyEvent[],
  now = new Date(),
) {
  const today = dayKey(now);
  const done = new Set(
    history.flatMap((w) =>
      w.ended !== null && w.ended <= +now ? [dayKey(w.ended)] : [],
    ),
  );
  const safe = new Set(
    events.filter((e) => e.kind !== "workout").map((e) => e.date),
  );
  const missed = events
    .map((e) => e.date)
    .filter(
      (d) =>
        d < today &&
        !safe.has(d) &&
        !done.has(d) &&
        ![0, 6].includes(new Date(d + "T12:00:00").getDay()),
    )
    .sort()
    .pop();
  return [...done].filter((d) => !missed || d > missed).length;
}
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
