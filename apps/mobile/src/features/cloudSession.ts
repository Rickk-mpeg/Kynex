import { useEffect, useSyncExternalStore } from 'react';
import { configure, prepareCloud, stage, status, synchronize } from '../data/cloud';
import { changed, subscribeTraining } from '../data/trainingChanges';
import { remote } from '../data/remote';
import { refreshLocal, trainingDatabase } from './session';

const maxAttempts = 6;
let current = '',
  epoch = 0,
  running = false,
  failures = 0,
  refreshing = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
let version = 0;
function notify() {
  version++;
  listeners.forEach((l) => l());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useCloud(owner: string) {
  useSyncExternalStore(subscribe, () => version);
  return {
    ...status(trainingDatabase(), owner),
    running,
    failures,
    paused: failures >= maxAttempts,
  };
}
export function setCloud(owner: string, opts: Parameters<typeof configure>[2]) {
  if (current !== owner || running) return;
  configure(trainingDatabase(), owner, opts);
  notify();
  void syncNow(owner);
}
export async function syncNow(owner: string, manual = true) {
  if (!owner || current !== owner || running) return;
  if (manual) failures = 0;
  else if (failures >= maxAttempts) return;
  const db = trainingDatabase(),
    generation = epoch;
  const active = () => current === owner && generation === epoch;
  if (!status(db, owner).enabled) return;
  clearTimeout(timer);
  running = true;
  notify();
  try {
    const before = status(db, owner).cursor;
    await synchronize(db, owner, remote(), active);
    if (!active()) return;
    failures = 0;
    if (status(db, owner).cursor !== before) {
      refreshing = true;
      try {
        refreshLocal(owner);
        changed(owner);
      } finally {
        refreshing = false;
      }
    }
  } catch {
    if (active()) {
      failures++;
      console.warn('KYNEX_SYNC_RETRY');
    }
  } finally {
    if (active()) {
      running = false;
      notify();
      if (failures < maxAttempts)
        timer = setTimeout(
          () => void syncNow(owner, false),
          failures ? Math.min(300000, 3000 * 2 ** Math.min(failures, 7)) : 90000,
        );
    }
  }
}
export function useBackgroundCloud(owner: string | undefined, online: boolean) {
  useEffect(() => {
    if (!owner || owner === 'demo-local') return;
    const db = trainingDatabase();
    prepareCloud(db);
    current = owner;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (current !== owner) return;
        if (online && failures < maxAttempts) void syncNow(owner, false);
        else
          try {
            stage(db, owner);
            notify();
          } catch {
            console.warn('KYNEX_QUEUE_PENDING');
          }
      }, 1200);
    };
    schedule();
    const off = subscribeTraining((id) => {
      if (id === owner && !refreshing && !running) {
        if (!failures || !online) schedule();
        else {
          try {
            stage(db, owner);
            notify();
          } catch {
            console.warn('KYNEX_QUEUE_PENDING');
          }
        }
      }
    });
    return () => {
      off();
      clearTimeout(timer);
      epoch++;
      current = '';
      running = false;
      failures = 0;
    };
  }, [owner, online]);
}
