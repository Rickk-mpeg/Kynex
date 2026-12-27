import { useEffect } from 'react';
import { trainingDatabase } from '../features/session';
import { subscribeTraining, changed } from '../data/trainingChanges';
import { repository } from './model';
import { deadline } from './restTimer';
import { signalRest } from './alertPolicy';
export async function requestBackgroundAlerts() {
  try {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return false;
    if ((await Notification.requestPermission()) !== 'granted') return false;
    return !!(await navigator.serviceWorker.getRegistration())?.active;
  } catch {
    return false;
  }
}
export function cancelRestNotification() {
  navigator.vibrate?.(0);
}
export function useRestAlerts(owner?: string) {
  useEffect(() => {
    if (!owner) return;
    const repo = repository(trainingDatabase(), owner);
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      const w = repo.active();
      if (!w || w.restAlert?.status !== 'pending') return;
      const end = deadline(w);
      if (end === null) return;
      if (end > Date.now()) {
        timer = setTimeout(check, end - Date.now());
        return;
      }
      if (!repo.claimRest(w.id, w.restAlert.id)) return;
      changed(owner);
      if (Date.now() - end >= 5000) return;
      if (
        w.backgroundAlerts &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        document.hidden
      ) {
        void navigator.serviceWorker
          .getRegistration()
          .then(async (reg) => {
            if (!reg) throw Error();
            await reg.showNotification('KYNEX', {
              body: 'Descanso concluído.',
              tag: 'kynex-rest',
              vibrate: [300],
            } as NotificationOptions);
          })
          .catch(() =>
            signalRest(
              () => navigator.vibrate?.(300),
              () => new Audio('/rest-end.wav').play(),
            ),
          );
        return;
      }
      void signalRest(
        () => navigator.vibrate?.(300),
        () => new Audio('/rest-end.wav').play(),
      );
    };
    const off = subscribeTraining((id) => {
      if (id === owner) check();
    });
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      clearTimeout(timer);
      off();
      document.removeEventListener('visibilitychange', check);
    };
  }, [owner]);
}
