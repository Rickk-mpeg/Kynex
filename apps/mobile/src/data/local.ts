import type { SQLiteDatabase } from 'expo-sqlite';

export type Theme = 'system' | 'light' | 'dark';
export type Profile = { id: string; display_name: string; timezone: string };
export type Account = {
  id: string;
  theme: Theme;
  profile: Profile | null;
  pending: boolean;
};

export function migrate(db: SQLiteDatabase) {
  db.execSync('PRAGMA foreign_keys = ON');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version;
  if (version > 2) throw new Error('Versão de banco incompatível');
  if (version === 2) return;
  db.withTransactionSync(() => {
    if (version === 0)
      db.execSync(`
      CREATE TABLE profile_cache (
        id TEXT PRIMARY KEY NOT NULL,
        display_name TEXT NOT NULL CHECK(length(trim(display_name)) BETWEEN 1 AND 60),
        timezone TEXT NOT NULL
      );
      CREATE TABLE onboarding_state (
        owner_id TEXT PRIMARY KEY NOT NULL REFERENCES profile_cache(id) ON DELETE CASCADE,
        pending INTEGER NOT NULL CHECK(pending IN (0, 1))
      );
      CREATE TABLE device_preferences (
        owner_id TEXT PRIMARY KEY NOT NULL,
        theme TEXT NOT NULL CHECK(theme IN ('system', 'light', 'dark'))
      );
    `);
    db.execSync(`
      CREATE TABLE strength_records (
        owner TEXT NOT NULL,
        kind TEXT NOT NULL CHECK(kind IN ('exercise','template','active','history')),
        id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        payload TEXT NOT NULL,
        PRIMARY KEY(owner,kind,id,revision)
      );
      CREATE UNIQUE INDEX current_workout ON strength_records(owner) WHERE kind='active';
      PRAGMA user_version = 2;
    `);
  });
}

export function localStore(db: SQLiteDatabase) {
  function theme(id: string, value: Theme) {
    db.runSync('INSERT OR REPLACE INTO device_preferences VALUES (?, ?)', id, value);
  }

  return {
    db,
    theme,
    read(id: string): Account {
      const prefs = db.getFirstSync<{ theme: Theme }>(
        'SELECT theme FROM device_preferences WHERE owner_id = ?',
        id,
      );
      const profile = db.getFirstSync<Profile>('SELECT * FROM profile_cache WHERE id = ?', id);
      const state = db.getFirstSync<{ pending: number }>(
        'SELECT pending FROM onboarding_state WHERE owner_id = ?',
        id,
      );
      return { id, theme: prefs?.theme ?? 'system', profile, pending: state?.pending === 1 };
    },
    save(profile: Profile, pending: boolean, preference?: Theme) {
      const { id, display_name, timezone } = profile;
      db.withTransactionSync(() => {
        db.runSync(
          'INSERT OR REPLACE INTO profile_cache VALUES (?, ?, ?)',
          id,
          display_name,
          timezone,
        );
        db.runSync('INSERT OR REPLACE INTO onboarding_state VALUES (?, ?)', id, Number(pending));
        if (preference) theme(id, preference);
      });
    },
    removeProfile(id: string) {
      db.runSync('DELETE FROM profile_cache WHERE id = ?', id);
    },
    clear(id: string, resetTraining = false) {
      db.withTransactionSync(() => {
        db.runSync('DELETE FROM profile_cache WHERE id = ?', id);
        if (resetTraining) db.runSync('DELETE FROM strength_records WHERE owner = ?', id);
        db.runSync('DELETE FROM device_preferences WHERE owner_id = ?', id);
      });
    },
  };
}
