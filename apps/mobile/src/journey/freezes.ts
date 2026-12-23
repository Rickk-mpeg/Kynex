import type { SQLiteDatabase } from 'expo-sqlite';
export function available(db: SQLiteDatabase, owner: string) {
  return db.getFirstSync<{ n: number }>(
    'SELECT 2+COALESCE(SUM(delta),0) AS n FROM freeze_transactions WHERE owner=?',
    owner,
  )!.n;
}
export function replenish(db: SQLiteDatabase, owner: string, week: string) {
  if (available(db, owner) < 3)
    db.runSync(
      'INSERT OR IGNORE INTO freeze_transactions VALUES(?,?,1,?)',
      owner,
      'week:' + week,
      week,
    );
}
