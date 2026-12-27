import { migrateV6, tablesV6 } from './migrationV6.ts';
import { migrateV5, ownerTables } from './migrationV5.ts';
import { derivedXp, type XpEntry } from '../journey/model.ts';
import { dayKey } from '../journey/dates.ts';
import { ledger } from '../journey/rewards.ts';
import { anatomy, musclesFor } from '../journey/muscles.ts';
import type { Workout, Exercise } from '../strength/model';
import type { SQLiteDatabase } from 'expo-sqlite';
export type BodyStyle = 'neutral' | 'male' | 'female';

export type Theme = 'system' | 'light' | 'dark';
export type Profile = { id: string; display_name: string; timezone: string };
export type Account = {
  id: string;
  theme: Theme;
  body?: BodyStyle;
  profile: Profile | null;
  pending: boolean;
};

export function migrate(db: SQLiteDatabase) {
  db.execSync('PRAGMA foreign_keys = ON');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version;
  if (version > 7) throw new Error('Versão de banco incompatível');
  if (version === 7) return;
  db.withTransactionSync(() => {
    if (version < 4) {
      if (version === 0)
        db.execSync(`
      CREATE TABLE profile_cache (id TEXT PRIMARY KEY NOT NULL,display_name TEXT NOT NULL CHECK(length(trim(display_name)) BETWEEN 1 AND 60),timezone TEXT NOT NULL);
      CREATE TABLE onboarding_state (owner_id TEXT PRIMARY KEY NOT NULL REFERENCES profile_cache(id) ON DELETE CASCADE,pending INTEGER NOT NULL CHECK(pending IN (0,1)));
      CREATE TABLE device_preferences (owner_id TEXT PRIMARY KEY NOT NULL,theme TEXT NOT NULL CHECK(theme IN ('system','light','dark')));
    `);
      if (version < 2)
        db.execSync(`
      CREATE TABLE strength_records (owner TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('exercise','template','active','history')),id TEXT NOT NULL,revision INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,kind,id,revision));
      CREATE UNIQUE INDEX current_workout ON strength_records(owner) WHERE kind='active';
    `);
      db.execSync(`
      CREATE TABLE IF NOT EXISTS journey_records (owner TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('event','xp','setting')),id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,kind,id));
      CREATE TABLE IF NOT EXISTS xp_transactions(owner TEXT NOT NULL,id TEXT NOT NULL,amount INTEGER NOT NULL,reason TEXT NOT NULL,at INTEGER NOT NULL,source TEXT,version INTEGER NOT NULL,day TEXT NOT NULL,PRIMARY KEY(owner,id));
CREATE TABLE IF NOT EXISTS exercise_muscles(owner TEXT NOT NULL,exercise_id TEXT NOT NULL,region TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('primary','secondary')),PRIMARY KEY(owner,exercise_id,region));
    `);
      if (
        !db
          .getAllSync<{ name: string }>('PRAGMA table_info(device_preferences)')
          .some((c) => c.name === 'body')
      )
        db.execSync(
          "ALTER TABLE device_preferences ADD COLUMN body TEXT NOT NULL DEFAULT 'neutral' CHECK(body IN ('male','female','neutral'))",
        );
      for (const [id, muscles] of Object.entries(anatomy)) {
        for (const r of [muscles.primary, ...muscles.secondary])
          db.runSync(
            'INSERT OR IGNORE INTO exercise_muscles VALUES (?,?,?,?)',
            '',
            id,
            r,
            r === muscles.primary ? 'primary' : 'secondary',
          );
      }
      for (const row of db.getAllSync<{ owner: string; payload: string }>(
        "SELECT owner,payload FROM strength_records WHERE kind='exercise'",
      )) {
        const e = JSON.parse(row.payload) as Exercise,
          m = musclesFor(e);
        if (m)
          for (const r of [m.primary, ...m.secondary])
            db.runSync(
              'INSERT OR IGNORE INTO exercise_muscles VALUES (?,?,?,?)',
              row.owner,
              e.id,
              r,
              r === m.primary ? 'primary' : 'secondary',
            );
      }
      // Freeze the same local days and totals that 0.3.1 displayed, once, before enabling new rules.
      for (const { owner } of db.getAllSync<{ owner: string }>(
        "SELECT owner FROM strength_records WHERE kind='history' UNION SELECT owner FROM journey_records WHERE kind='xp'",
      )) {
        const history = db
          .getAllSync<{ payload: string }>(
            "SELECT payload FROM strength_records WHERE owner=? AND kind='history' ORDER BY rowid DESC",
            owner,
          )
          .map((r) => JSON.parse(r.payload) as Workout);
        const xp = db
          .getAllSync<{ payload: string }>(
            "SELECT payload FROM journey_records WHERE owner=? AND kind='xp'",
            owner,
          )
          .map((r) => JSON.parse(r.payload) as XpEntry);
        for (const e of derivedXp(history, xp).entries) ledger(db, owner).legacy(e);
        for (const w of history)
          if (!w.localDate)
            db.runSync(
              "UPDATE strength_records SET payload=? WHERE owner=? AND id=? AND kind='history'",
              JSON.stringify({ ...w, localDate: dayKey(w.ended ?? w.started) }),
              owner,
              w.id,
            );
      }
    }
    if (version < 5) migrateV5(db);
    if (version < 6) migrateV6(db);
    db.execSync(`
      CREATE TABLE IF NOT EXISTS tracks(owner TEXT NOT NULL,id TEXT NOT NULL,day TEXT,summary TEXT NOT NULL,route TEXT NOT NULL,PRIMARY KEY(owner,id));
      CREATE UNIQUE INDEX IF NOT EXISTS ongoing_track ON tracks(owner) WHERE day IS NULL;
      PRAGMA user_version=7;`);
  });
}
export function localStore(db: SQLiteDatabase) {
  function theme(id: string, value: Theme) {
    db.runSync(
      'INSERT INTO device_preferences(owner_id,theme) VALUES (?,?) ON CONFLICT(owner_id) DO UPDATE SET theme=excluded.theme',
      id,
      value,
    );
  }
  return {
    db,
    theme,
    body(id: string, value: BodyStyle) {
      db.runSync(
        "INSERT INTO device_preferences(owner_id,theme,body) VALUES (?,'system',?) ON CONFLICT(owner_id) DO UPDATE SET body=excluded.body",
        id,
        value,
      );
    },
    read(id: string): Account {
      const prefs = db.getFirstSync<{ theme: Theme; body: BodyStyle }>(
        'SELECT theme,body FROM device_preferences WHERE owner_id=?',
        id,
      );
      const profile = db.getFirstSync<Profile>('SELECT * FROM profile_cache WHERE id=?', id);
      const state = db.getFirstSync<{ pending: number }>(
        'SELECT pending FROM onboarding_state WHERE owner_id=?',
        id,
      );
      return {
        id,
        ...(prefs?.body && prefs.body !== 'neutral' ? { body: prefs.body } : {}),
        theme: prefs?.theme ?? 'system',
        profile,
        pending: state?.pending === 1,
      };
    },
    save(profile: Profile, pending: boolean, preference?: Theme, onboarding = false) {
      const { id, display_name, timezone } = profile;
      db.withTransactionSync(() => {
        db.runSync(
          'INSERT OR REPLACE INTO profile_cache VALUES (?,?,?)',
          id,
          display_name,
          timezone,
        );
        db.runSync('INSERT OR REPLACE INTO onboarding_state VALUES (?,?)', id, Number(pending));
        if (preference) theme(id, preference);
        if (onboarding)
          db.runSync(
            "INSERT OR IGNORE INTO journey_records VALUES(?,'setting','pendingWelcome','true')",
            id,
          );
      });
    },
    removeProfile(id: string) {
      db.runSync('DELETE FROM profile_cache WHERE id=?', id);
    },
    clear(id: string, resetTraining = false) {
      db.withTransactionSync(() => {
        db.runSync('DELETE FROM profile_cache WHERE id=?', id);
        if (resetTraining) {
          for (const table of ['tracks', ...tablesV6, ...ownerTables])
            db.runSync('DELETE FROM ' + table + ' WHERE owner=?', id);
          db.runSync('DELETE FROM xp_transactions WHERE owner=?', id);
          db.runSync('DELETE FROM exercise_muscles WHERE owner=?', id);
          db.runSync('DELETE FROM strength_records WHERE owner=?', id);
          db.runSync('DELETE FROM journey_records WHERE owner=?', id);
        }
        db.runSync('DELETE FROM device_preferences WHERE owner_id=?', id);
      });
    },
  };
}
