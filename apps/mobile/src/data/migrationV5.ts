import type { SQLiteDatabase } from 'expo-sqlite';
import type { Workout } from '../strength/model';
import { restoreTimer } from '../strength/restTimer.ts';
import { validActivity } from '../journey/rewards.ts';
import { sessionDay } from '../journey/dates.ts';

export const ownerTables = [
  'training_profiles',
  'training_plan_sessions',
  'training_plan_versions',
  'training_plans',
  'photo_links',
  'photo_assets',
  'streak_days',
  'streak_goals',
  'streak_milestones',
  'freeze_transactions',
] as const;
export function migrateV5(db: SQLiteDatabase) {
  db.execSync(`
 CREATE TABLE IF NOT EXISTS training_profiles(owner TEXT PRIMARY KEY, payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS training_plans(owner TEXT,id TEXT,name TEXT NOT NULL,active INTEGER NOT NULL,revision INTEGER NOT NULL,PRIMARY KEY(owner,id));
 CREATE TABLE IF NOT EXISTS training_plan_versions(owner TEXT,id TEXT,revision INTEGER,split TEXT NOT NULL,PRIMARY KEY(owner,id,revision));
 CREATE TABLE IF NOT EXISTS training_plan_sessions(owner TEXT,id TEXT,revision INTEGER,weekday INTEGER,template TEXT,version INTEGER,PRIMARY KEY(owner,id,revision,weekday));
 CREATE TABLE IF NOT EXISTS photo_assets(owner TEXT,id TEXT,path TEXT NOT NULL,PRIMARY KEY(owner,id));
 CREATE TABLE IF NOT EXISTS photo_links(owner TEXT,target TEXT,asset TEXT NOT NULL,PRIMARY KEY(owner,target),FOREIGN KEY(owner,asset) REFERENCES photo_assets(owner,id));
 CREATE TABLE IF NOT EXISTS streak_days(owner TEXT,day TEXT,source TEXT,zone TEXT,celebrated INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(owner,day));
 CREATE TABLE IF NOT EXISTS streak_goals(owner TEXT,target INTEGER CHECK(target>0),selected INTEGER,completed TEXT,PRIMARY KEY(owner,target));
 CREATE TABLE IF NOT EXISTS streak_milestones(owner TEXT,target INTEGER,day TEXT,ack INTEGER DEFAULT 0,PRIMARY KEY(owner,target));
 CREATE TABLE IF NOT EXISTS freeze_transactions(owner TEXT,id TEXT,delta INTEGER CHECK(delta IN(-1,1)),day TEXT,PRIMARY KEY(owner,id));
 `);
  // Preserve the original v4 records and dates. Legacy imports never replay rewards or ignition.
  for (const row of db.getAllSync<{ owner: string; payload: string; kind: string }>(
    "SELECT owner,payload,kind FROM strength_records WHERE kind IN ('active','history') ORDER BY rowid",
  )) {
    const w = JSON.parse(row.payload) as Workout;
    if (row.kind === 'active') {
      const next = restoreTimer(w);
      if (next !== w)
        db.runSync(
          "UPDATE strength_records SET payload=? WHERE owner=? AND id=? AND kind='active'",
          JSON.stringify(next),
          row.owner,
          w.id,
        );
    } else if (w.entries?.length && validActivity(w)) {
      db.runSync(
        'INSERT OR IGNORE INTO streak_days(owner,day,source,celebrated) VALUES(?,?,?,1)',
        row.owner,
        sessionDay(w),
        w.id,
      );
    }
  }
  db.execSync('PRAGMA user_version=5');
}
