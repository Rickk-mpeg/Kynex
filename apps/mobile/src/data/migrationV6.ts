import type { SQLiteDatabase } from 'expo-sqlite';
export const tablesV6 = [
  'recovery_notes',
  'weekly_rules',
  'continuity_days',
  'wallet_entries',
  'store_items',
] as const;
export function migrateV6(db: SQLiteDatabase) {
  db.execSync(`
 CREATE TABLE IF NOT EXISTS recovery_notes(owner TEXT NOT NULL,id TEXT NOT NULL,at INTEGER NOT NULL,kind TEXT NOT NULL,note TEXT NOT NULL,session TEXT,exercise TEXT,PRIMARY KEY(owner,id));
 CREATE TABLE IF NOT EXISTS weekly_rules(owner TEXT NOT NULL,since TEXT NOT NULL,days TEXT NOT NULL,created TEXT NOT NULL,PRIMARY KEY(owner,since));
 CREATE TABLE IF NOT EXISTS continuity_days(owner TEXT NOT NULL,day TEXT NOT NULL,state TEXT NOT NULL,count INTEGER NOT NULL,zone TEXT NOT NULL,freezeStart TEXT,PRIMARY KEY(owner,day));
 CREATE TABLE IF NOT EXISTS wallet_entries(owner TEXT NOT NULL,id TEXT NOT NULL,at INTEGER NOT NULL,kind TEXT NOT NULL,delta INTEGER NOT NULL,item TEXT,reference TEXT,localDay TEXT NOT NULL,PRIMARY KEY(owner,id));
 CREATE TABLE IF NOT EXISTS store_items(owner TEXT NOT NULL,id TEXT NOT NULL,item TEXT NOT NULL,status TEXT NOT NULL,PRIMARY KEY(owner,id));
 CREATE UNIQUE INDEX IF NOT EXISTS permanent_reward ON store_items(owner,item) WHERE item!='blocker' AND status!='reversed';
 PRAGMA user_version=6;`);
}
