import type { SQLiteDatabase } from 'expo-sqlite';
type Value = number | string | null | Uint8Array;
type Engine = {
  run(sql: string, args?: Value[]): void;
  exec(sql: string, args?: Value[]): { columns: string[]; values: Value[][] }[];
  export(): Uint8Array;
  getRowsModified(): number;
};
export type Library = { Database: new (bytes?: Uint8Array) => Engine };
// SQL.js keeps the existing synchronous domain transactions. Snapshot once per
// committed change into IndexedDB, in creation order, never into Cache Storage.
export function adapt(engine: Engine, save: (data: Uint8Array) => void) {
  let inside = false,
    dirty = false;
  function flush() {
    if (inside || !dirty) return;
    const bytes = engine.export();
    engine.run('PRAGMA foreign_keys=ON');
    save(bytes);
    dirty = false;
  }
  function rows(sql: string, ...args: Value[]) {
    const result = engine.exec(sql, args)[0];
    return (
      result?.values.map((values) =>
        Object.fromEntries(result.columns.map((k, i) => [k, values[i]])),
      ) ?? []
    );
  }
  return {
    getAllSync: rows,
    getFirstSync: (sql: string, ...args: Value[]) => rows(sql, ...args)[0] ?? null,
    runSync(sql: string, ...args: Value[]) {
      engine.run(sql, args);
      const changes = engine.getRowsModified();
      if (changes) {
        dirty = true;
        flush();
      }
      return { changes };
    },
    execSync(sql: string) {
      engine.run(sql);
      if (!sql.startsWith('PRAGMA foreign_keys')) {
        dirty = true;
        flush();
      }
    },
    withTransactionSync(action: () => void) {
      if (inside) throw Error('Nested transaction');
      engine.run('BEGIN');
      inside = true;
      try {
        action();
        engine.run('COMMIT');
      } catch (e) {
        engine.run('ROLLBACK');
        dirty = false;
        throw e;
      } finally {
        inside = false;
      }
      flush();
    },
  } as unknown as SQLiteDatabase;
}
