import { expect, jest, test, beforeEach, afterEach } from '@jest/globals';
import * as fs from 'expo-file-system/legacy';
import {
  launchCameraAsync,
  requestCameraPermissionsAsync,
  launchImageLibraryAsync,
} from 'expo-image-picker';
import { ImageManipulator } from 'expo-image-manipulator';
import { pickPhoto } from '../src/photos/storage';
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///private/',
  makeDirectoryAsync: jest.fn(),
  copyAsync: jest.fn(),
  getFreeDiskStorageAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  deleteAsync: jest.fn(async () => {}),
}));
jest.mock('expo-image-picker', () => ({
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'unique' }));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn() },
}));
const saveAsync = jest.fn(async () => ({ uri: 'file:///cache/processed.jpg' }));
const resize = jest.fn();
const commit = jest.fn();
beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  fs.getFreeDiskStorageAsync.mockResolvedValue(1e9);
  fs.getInfoAsync.mockResolvedValue({ exists: true, size: 21232 });
  ImageManipulator.manipulate.mockReturnValue({ resize, renderAsync: async () => ({ saveAsync }) });
  launchImageLibraryAsync.mockResolvedValue({
    assets: [{ uri: 'content://image', width: 3100, height: 2340 }],
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});
test.each(['jpeg', 'png', 'webp', 'heic'])('import %s with a native codec adapter', async (ext) => {
  const uri = (ext === 'png' ? 'file:///tmp/' : 'content://gallery/') + 'selected.' + ext;
  launchImageLibraryAsync.mockResolvedValue({ assets: [{ uri, width: 3100, height: 2340 }] });
  expect(await pickPhoto('a', commit)).toBeUndefined();
  expect(ImageManipulator.manipulate).toHaveBeenCalledWith(uri);
  expect(resize).toHaveBeenCalledWith({ width: 1440 });
  expect(saveAsync).toHaveBeenCalledWith({ compress: 0.8, format: 'jpeg' });
  expect(commit).toHaveBeenCalledWith({
    id: 'unique',
    path: 'file:///private/kynex-photos/a/unique.jpg',
  });
});
test('permission denied, cancellation, lost access, storage full and invalid write', async () => {
  launchImageLibraryAsync.mockResolvedValueOnce({ canceled: true });
  expect(await pickPhoto('a', commit)).toBeUndefined();
  launchImageLibraryAsync.mockRejectedValueOnce(Error('permission denied'));
  expect(await pickPhoto('a', commit)).toMatch(/Permita/);
  ImageManipulator.manipulate.mockImplementationOnce(() => {
    throw Error('expired');
  });
  expect(await pickPhoto('a', commit)).toMatch(/abrir/);
  fs.getFreeDiskStorageAsync.mockResolvedValueOnce(1);
  expect(await pickPhoto('a', commit)).toMatch(/espaço/);
  fs.getInfoAsync.mockResolvedValueOnce({ exists: true }).mockResolvedValueOnce({ exists: false });
  expect(await pickPhoto('a', commit)).toMatch(/salvar/);
  expect(commit).not.toHaveBeenCalled();
  expect(fs.deleteAsync).toHaveBeenCalledWith('file:///private/kynex-photos/a/unique.jpg', {
    idempotent: true,
  });
});
test('optional crop and storage transaction failure preserve previous references', async () => {
  const message = await pickPhoto(
    'a',
    () => {
      throw Error('SQLITE_FULL');
    },
    true,
  );
  expect(launchImageLibraryAsync).toHaveBeenCalledWith(
    expect.objectContaining({ allowsEditing: true, aspect: [1, 1] }),
  );
  expect(message).toMatch(/espaço/);
  expect(fs.deleteAsync).toHaveBeenCalledWith('file:///private/kynex-photos/a/unique.jpg', {
    idempotent: true,
  });
});

test('an interrupted reservation leaves the current photo intact and no pending copy', async () => {
  const reserve = jest.fn(() => {
    throw Error('SQLITE_FULL');
  });
  const message = await pickPhoto('a', commit, false, reserve);
  expect(message).toMatch(/espaço/);
  expect(reserve).toHaveBeenCalledTimes(1);
  expect(fs.copyAsync).not.toHaveBeenCalled();
  expect(commit).not.toHaveBeenCalled();
  expect(fs.deleteAsync).toHaveBeenCalledWith('file:///cache/processed.jpg', { idempotent: true });
});

test('camera permission, crop and preview cancellation before the private write', async () => {
  requestCameraPermissionsAsync
    .mockResolvedValueOnce({ granted: false })
    .mockResolvedValue({ granted: true });
  launchCameraAsync.mockResolvedValue({
    assets: [{ uri: 'file:///cache/c.jpg', width: 600, height: 600 }],
  });
  const capture = (accept) => pickPhoto('a', commit, true, undefined, true, async () => accept);
  expect(await capture(true)).toMatch(/câmera/);
  expect(launchCameraAsync).not.toHaveBeenCalled();
  await capture(false);
  expect(commit).not.toHaveBeenCalled();
  await capture(true);
  expect(launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true }));
  expect(commit).toHaveBeenCalledTimes(1);
});
