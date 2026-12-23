import type { SQLiteDatabase } from 'expo-sqlite';
export function photos(db: SQLiteDatabase, owner: string) {
  const asset = (target: string) =>
    db.getFirstSync<{ id: string; path: string }>(
      'SELECT a.id,a.path FROM photo_links l JOIN photo_assets a ON a.owner=l.owner AND a.id=l.asset WHERE l.owner=? AND l.target=?',
      owner,
      target,
    );
  const legacy = (target: string) =>
    db.getFirstSync<{ payload: string }>(
      "SELECT payload FROM journey_records WHERE owner=? AND kind='setting' AND id=?",
      owner,
      'photo:' + target,
    )?.payload;
  return {
    uri(target: string) {
      return asset(target)?.path ?? legacy(target);
    },
    // Call inside the transaction that creates the new template, event or session.
    copy(from: string, to: string) {
      if (asset(to) || legacy(to)) return;
      const original = asset(from);
      if (original) db.runSync('INSERT INTO photo_links VALUES(?,?,?)', owner, to, original.id);
      else {
        const data = legacy(from);
        if (data)
          db.runSync(
            "INSERT INTO journey_records VALUES(?,'setting',?,?)",
            owner,
            'photo:' + to,
            data,
          );
      }
    },
    reserve(next: { id: string; path: string }) {
      db.runSync('INSERT INTO photo_assets VALUES(?,?,?)', owner, next.id, next.path);
    },
    replace(target: string, next?: { id: string; path: string }, reserved = false) {
      let obsolete: string | undefined;
      db.withTransactionSync(() => {
        const old = asset(target);
        if (next) {
          if (reserved) {
            if (
              !db.getFirstSync(
                'SELECT 1 FROM photo_assets WHERE owner=? AND id=? AND path=?',
                owner,
                next.id,
                next.path,
              )
            )
              throw Error('Expired photo import');
          } else db.runSync('INSERT INTO photo_assets VALUES(?,?,?)', owner, next.id, next.path);
          db.runSync('INSERT OR REPLACE INTO photo_links VALUES(?,?,?)', owner, target, next.id);
        } else db.runSync('DELETE FROM photo_links WHERE owner=? AND target=?', owner, target);
        db.runSync(
          "DELETE FROM journey_records WHERE owner=? AND kind='setting' AND id=?",
          owner,
          'photo:' + target,
        );
        if (
          old &&
          !db.getFirstSync('SELECT 1 FROM photo_links WHERE owner=? AND asset=?', owner, old.id)
        )
          obsolete = old.path;
      });
      return obsolete;
    },
  };
}
