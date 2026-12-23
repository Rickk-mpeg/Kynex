import type { SQLiteDatabase } from 'expo-sqlite';

// Use the owning transaction. A rollback must restore both the target and the link.
// Unlinked asset rows are a durable retry list, never a reason to scan arbitrary files.
export function detachPhoto(db: SQLiteDatabase, owner: string, target: string) {
  db.runSync('DELETE FROM photo_links WHERE owner=? AND target=?', owner, target);
  db.runSync(
    "DELETE FROM journey_records WHERE owner=? AND kind='setting' AND id=?",
    owner,
    'photo:' + target,
  );
}

const unused = 'NOT EXISTS (SELECT 1 FROM photo_links l WHERE l.owner=a.owner AND l.asset=a.id)';
export async function collectPhotos(
  db: SQLiteDatabase,
  owner: string,
  directory: string,
  erase: (path: string) => Promise<void>,
  writing: ReadonlySet<string> = new Set(),
) {
  if (!directory || !owner || owner === '.' || owner === '..') return;
  const rows = db.getAllSync<{ id: string; path: string }>(
    'SELECT id,path FROM photo_assets a WHERE owner=? AND ' + unused,
    owner,
  );
  for (const { id, path } of rows) {
    if (writing.has(path)) continue;
    // Only private UUID files issued by this importer are eligible.
    if (
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ||
      path !== directory + 'kynex-photos/' + encodeURIComponent(owner) + '/' + id + '.jpg'
    )
      continue;
    if (
      db.getFirstSync(
        'SELECT 1 FROM photo_assets a JOIN photo_links l ON l.owner=a.owner AND l.asset=a.id WHERE a.path=?',
        path,
      )
    )
      continue;
    try {
      await erase(path);
      db.runSync(
        'DELETE FROM photo_assets AS a WHERE owner=? AND id=? AND path=? AND ' + unused,
        owner,
        id,
        path,
      );
    } catch {
      // Keep the row for retry on next launch. Never log owner, path or content.
      console.warn('Photo cleanup deferred');
    }
  }
}
