import type { SQLiteDatabase } from 'expo-sqlite';
export async function erase() {
  /* Image bytes are part of the local database. */
}
export async function collectUnused(db: SQLiteDatabase, owner: string) {
  db.runSync(
    'DELETE FROM photo_assets AS a WHERE owner=? AND NOT EXISTS(SELECT 1 FROM photo_links l WHERE l.owner=a.owner AND l.asset=a.id)',
    owner,
  );
}
export async function pickPhoto(
  owner: string,
  commit: (next: { id: string; path: string }) => unknown,
  crop: boolean,
  reserve: unknown,
  camera: boolean,
  confirm: (path: string) => Promise<boolean>,
) {
  const file = await new Promise<File | undefined>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (camera) input.capture = 'environment';
    input.onchange = () => resolve(input.files?.[0]);
    input.oncancel = () => resolve(undefined);
    input.click();
  });
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    const w = img.naturalWidth,
      h = img.naturalHeight;
    const sw = crop ? Math.min(w, h) : w,
      sh = crop ? sw : h,
      scale = Math.min(1, 800 / Math.max(sw, sh));
    canvas.width = sw * scale;
    canvas.height = sh * scale;
    canvas
      .getContext('2d')!
      .drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    const path = canvas.toDataURL('image/jpeg', 0.75);
    if (await confirm(path)) commit({ id: crypto.randomUUID(), path });
  } finally {
    URL.revokeObjectURL(url);
  }
}
