import type { SQLiteDatabase } from 'expo-sqlite';
import { Alert } from 'react-native';
import { adapt, type Library } from './sqlSnapshot';
let connection: Promise<SQLiteDatabase> | undefined;

async function connect() {
  const library = await (window as unknown as { initSqlJs: () => Promise<Library> }).initSqlJs();
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('kynex-offline', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('snapshots');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  const bytes = await new Promise<Uint8Array | undefined>((resolve, reject) => {
    const read = db.transaction('snapshots').objectStore('snapshots').get('training');
    read.onsuccess = () => resolve(read.result);
    read.onerror = () => reject(read.error);
  });
  let pending = 0,
    failed = false;
  window.addEventListener('beforeunload', (event) => {
    if (pending || failed) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  const warning = () => {
    if (!failed)
      window.alert('Falha ao salvar. Mantenha esta aba aberta e libere espaço no navegador.');
    failed = true;
  };
  return adapt(new library.Database(bytes), (data) => {
    try {
      const tx = db.transaction('snapshots', 'readwrite');
      pending++;
      tx.oncomplete = () => {
        pending--;
        failed = false;
      };
      tx.onabort = () => {
        pending--;
        warning();
      };
      tx.objectStore('snapshots').put(data, 'training');
    } catch {
      warning();
    }
  });
}
export function openLocal() {
  if (!connection)
    connection = new Promise<SQLiteDatabase>((resolve, reject) => {
      if (!navigator.locks) {
        reject(Error('Web Locks unavailable'));
        return;
      }
      navigator.locks
        .request('kynex-training', { ifAvailable: true }, async (lock) => {
          if (!lock) {
            window.alert(
              'A KYNEX já está aberta em outra aba. Feche a outra aba e tente novamente.',
            );
            reject(Error('busy'));
            return;
          }
          try {
            resolve(await connect());
            await new Promise<void>(() => {});
          } catch (e) {
            reject(e);
          }
        })
        .catch(reject);
    }).catch((e) => {
      connection = undefined;
      throw e;
    });
  return connection;
}

// React Native Web's Alert implementation is a no-op. Preserve all options,
// including cancel and destructive actions, with a keyboard-accessible dialog.
if (typeof window !== 'undefined') {
  Alert.alert = (title, body, buttons) => {
    const dialog = document.createElement('dialog');
    dialog.style.cssText =
      'max-width:min(88vw,420px);box-sizing:border-box;border:0;border-radius:22px;padding:24px;background:#211d32;color:white;font:16px/1.5 system-ui';
    const heading = document.createElement('strong');
    heading.textContent = title ?? 'KYNEX';
    const note = document.createElement('p');
    note.textContent = body ?? '';
    dialog.append(heading, note);
    for (const option of buttons?.length ? buttons : [{ text: 'OK' }]) {
      const b = document.createElement('button');
      b.textContent = option.text ?? 'OK';
      b.style.cssText =
        'display:block;width:100%;min-height:48px;border:0;border-radius:12px;margin-top:10px;font:inherit;color:white;background:' +
        (option.style === 'destructive' ? '#ad2843' : '#6938cd');
      b.onclick = () => {
        dialog.close();
        option.onPress?.();
      };
      dialog.append(b);
    }
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  };
}
