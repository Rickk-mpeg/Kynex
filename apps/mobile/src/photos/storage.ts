import type { SQLiteDatabase } from 'expo-sqlite';
import { collectPhotos } from './cleanup';
import * as fs from 'expo-file-system/legacy';
import { randomUUID } from 'expo-crypto';
import * as picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
const writing = new Set<string>();
const messages = {
  permission: 'Permita o acesso à imagem e selecione a foto novamente.',
  storage: 'Libere espaço no aparelho e tente novamente.',
  read: 'Não foi possível abrir a imagem. Selecione uma foto disponível no aparelho.',
  write: 'Não foi possível salvar a foto. Verifique o armazenamento e tente novamente.',
};
export async function erase(path?: string) {
  if (path && fs.documentDirectory && path.startsWith(fs.documentDirectory + 'kynex-photos/'))
    await fs
      .deleteAsync(path, { idempotent: true })
      .catch(() => console.warn('Photo cleanup deferred'));
}
export async function pickPhoto(
  owner: string,
  commit: (next: { id: string; path: string }) => string | undefined,
  crop = false,
  reserve?: (next: { id: string; path: string }) => void,
  camera = false,
  confirm?: (uri: string) => Promise<boolean>,
) {
  let stage: keyof typeof messages = 'read',
    pending: string | undefined,
    temp: string | undefined;
  try {
    if (camera && !(await picker.requestCameraPermissionsAsync()).granted)
      return 'Permita a câmera nas configurações ou escolha uma foto da galeria.';
    const launch = camera ? picker.launchCameraAsync : picker.launchImageLibraryAsync;
    const selection = await launch({
      mediaTypes: ['images'],
      quality: 1,
      exif: false,
      allowsEditing: crop,
      ...(crop ? { aspect: [1, 1] as [number, number] } : {}),
    });
    if (selection.canceled) return;
    const a = selection.assets[0];
    if (!a?.uri || !/^(file|content):\/\//.test(a.uri)) throw Error('invalid');
    stage = 'storage';
    if (!fs.documentDirectory || (await fs.getFreeDiskStorageAsync()) < 4 * 1024 * 1024)
      throw Error('space');
    stage = 'read';
    const ctx = ImageManipulator.manipulate(a.uri);
    if (Math.max(a.width, a.height) > 1440)
      ctx.resize(a.width >= a.height ? { width: 1440 } : { height: 1440 });
    const image = await ctx.renderAsync();
    const result = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    temp = result.uri;
    if (confirm && !(await confirm(temp))) return;
    stage = 'write';
    const dir = fs.documentDirectory + 'kynex-photos/' + encodeURIComponent(owner) + '/';
    if (!(await fs.getInfoAsync(dir)).exists)
      await fs.makeDirectoryAsync(dir, { intermediates: true });
    const id = randomUUID();
    const path = dir + id + '.jpg';
    reserve?.({ id, path });
    pending = path;
    writing.add(path);
    await fs.copyAsync({ from: temp, to: pending });
    const info = await fs.getInfoAsync(pending);
    if (!info.exists || !info.size) throw Error('empty');
    commit({ id, path });
    writing.delete(path);
    pending = undefined;
  } catch (error) {
    const detail = String((error as { code?: string })?.code) + ' ' + String(error);
    if (/permission|denied|EACCES/i.test(detail)) stage = 'permission';
    if (/ENOSPC|SQLITE_FULL|no space|disk is full/i.test(detail)) stage = 'storage';
    console.warn('Photo import failed', stage);
    await erase(pending);
    return messages[stage];
  } finally {
    if (pending) writing.delete(pending);
    if (temp) await fs.deleteAsync(temp, { idempotent: true }).catch(() => {});
  }
}

export async function collectUnused(db: SQLiteDatabase, owner: string) {
  if (fs.documentDirectory)
    await collectPhotos(
      db,
      owner,
      fs.documentDirectory,
      (path) => fs.deleteAsync(path, { idempotent: true }),
      writing,
    );
}
