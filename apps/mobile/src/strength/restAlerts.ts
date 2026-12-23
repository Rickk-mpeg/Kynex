import { useEffect } from 'react';
import { AppState, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { trainingDatabase } from '../features/session';
import { repository } from './model';

import { signalRest } from './alertPolicy';

const prefix = 'kynex-rest-';
const channel = 'kynex-rest-v1';
let player: ReturnType<typeof createAudioPlayer> | undefined;
let activeDirectId: string | undefined;
let ownerInUse: string | undefined;

export async function requestBackgroundAlerts() {
  try {
    await Notifications.setNotificationChannelAsync(channel, {
      name: 'Fim do descanso',
      // SDK exports these enums through its barrel; ESLint cannot resolve the re-export.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      enableVibrate: true,
      vibrationPattern: [0, 300],
      bypassDnd: false,
      // eslint-disable-next-line import/namespace
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
    return permission.granted;
  } catch {
    return false;
  }
}

export function cancelRestNotification(id: string | undefined) {
  if (!id) return;
  if (activeDirectId === id) {
    activeDirectId = undefined;
    try {
      Vibration.cancel();
      player?.pause();
    } catch {
      /* Optional hardware. */
    }
  }
  void Notifications.cancelScheduledNotificationAsync(prefix + id).catch(() => {});
}
async function playSound(stillCurrent: () => boolean) {
  await setAudioModeAsync({
    playsInSilentMode: false,
    interruptionMode: 'mixWithOthers',
    shouldPlayInBackground: false,
  });
  if (!stillCurrent()) return;
  player ??= createAudioPlayer(require('../../assets/sounds/rest-end.wav'));
  await player.seekTo(0);
  if (stillCurrent()) player.play();
}
async function notifyDirect(id: string, stillCurrent: () => boolean) {
  activeDirectId = id;
  await signalRest(
    () => {
      if (stillCurrent()) Vibration.vibrate(300);
    },
    () => playSound(stillCurrent),
  );
}
export function useRestAlerts(owner: string | undefined) {
  useEffect(() => {
    if (!owner) return;
    ownerInUse = owner;
    const repo = repository(trainingDatabase(), owner);
    let disposed = false;
    let previous: string | undefined;
    let running = false;

    // Do not replay the native notification through JS. The channel controls sound and vibration separately.
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        let show = false;
        try {
          const current = repo.active();
          show =
            ownerInUse === owner &&
            notification.request.identifier === prefix + current?.restAlert?.id &&
            current?.restAlert?.mode === 'system' &&
            current.paused === null;
        } catch {
          /* Session data unavailable. */
        }
        return {
          shouldShowBanner: show,
          shouldShowList: show,
          shouldPlaySound: show,
          shouldSetBadge: false,
        };
      },
    });

    async function tick() {
      if (disposed || running) return;
      running = true;
      try {
        let w = repo.active();
        const id = w?.restAlert?.id;
        if (previous && previous !== id) cancelRestNotification(previous);
        previous = id;
        if (
          disposed ||
          !w ||
          w.paused !== null ||
          w.ended !== null ||
          !w.restUntil ||
          !w.restAlert ||
          !id
        )
          return;
        if (w.restAlert.status !== 'pending') return;
        const due = Date.now() >= w.restUntil;
        if (!due && w.restAlert.mode === 'system') {
          const deadline = w.restUntil;
          // One persistent claim before scheduling. A restarted JS process never schedules the same rest twice.
          w = repo.claimRest(w.id, id);
          if (w?.restAlert?.id !== id || w.restAlert.status !== 'claimed') return;
          try {
            const permission = await Notifications.getPermissionsAsync();
            if (!permission.granted || disposed || repo.active()?.restAlert?.id !== id)
              throw new Error('Indisponível');
            await Notifications.scheduleNotificationAsync({
              identifier: prefix + id,
              content: {
                title: 'Descanso concluído',
                body: 'Continue quando estiver pronto.',
                sound: 'default',
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: deadline,
                channelId: channel,
              },
            });
            if (disposed || repo.active()?.restAlert?.id !== id) cancelRestNotification(id);
          } catch {
            // Fall back to foreground only after confirming cancellation, so the two paths cannot replay.
            try {
              await Notifications.cancelScheduledNotificationAsync(prefix + id);
              if (!disposed && w)
                repo.change(w.id, (current) =>
                  current.restAlert?.id === id
                    ? { ...current, restAlert: { id, mode: 'direct', status: 'pending' } }
                    : current,
                );
            } catch {
              /* Uncertain native state: prefer no duplicate. */
            }
          }
        } else if (due && AppState.currentState === 'active') {
          const claimed = repo.claimRest(w.id, id);
          if (claimed?.restAlert?.id === id && claimed.restAlert.status === 'claimed')
            await notifyDirect(id, () => !disposed && repo.active()?.restAlert?.id === id);
        }
      } catch {
        /* A failed database read must not crash navigation. */
      } finally {
        running = false;
      }
    }

    // Clean abandoned local notifications after restart, without touching other notification types.
    void Notifications.getAllScheduledNotificationsAsync()
      .then((items) => {
        if (disposed) return;
        const current = repo.active()?.restAlert?.id;
        for (const item of items) {
          if (item.identifier.startsWith(prefix) && item.identifier !== prefix + current)
            void Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
        }
      })
      .catch(() => {});
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') void tick();
    });
    const interval = setInterval(() => void tick(), 350);
    void tick();
    return () => {
      disposed = true;
      ownerInUse = undefined;
      sub.remove();
      clearInterval(interval);
      // On logout or profile reset, remove this account's pending alert.
      if (previous) cancelRestNotification(previous);
      Notifications.setNotificationHandler(null);
    };
  }, [owner]);
}
