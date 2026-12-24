import { deadline as restDeadline } from './restTimer';
import { subscribeTraining, changed } from '../data/trainingChanges';
import { useEffect } from 'react';
import { AppState, Platform, Vibration } from 'react-native';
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
    if (Platform.OS === 'android') {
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
    }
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
// A stalled permission or queue read must not occupy the observer past the deadline.
// Dispatch itself is never raced against a fallback. The OS could still deliver it.
async function inspectBefore<T>(deadline: number, read: Promise<T>): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      read,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(Error('Alert check timed out')),
          Math.max(0, Math.min(3000, deadline - Date.now())),
        );
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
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
    let wake: ReturnType<typeof setTimeout> | undefined;
    let retry = false;
    let verified: string | undefined;

    // Do not replay the native notification through JS. The OS controls notification feedback.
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
      if (disposed) return;
      if (running) {
        retry = true;
        return;
      }
      if (wake) clearTimeout(wake);
      running = true;
      try {
        const w = repo.active();
        const id = w?.restAlert?.id;
        const deadline = w && restDeadline(w);
        if (previous && previous !== id) cancelRestNotification(previous);
        previous = id;
        if (
          disposed ||
          !w ||
          w.paused !== null ||
          w.ended !== null ||
          !deadline ||
          !w.restAlert ||
          !id
        )
          return;
        const due = Date.now() >= deadline;
        if (due && w.timer?.status === 'running') {
          repo.change(w.id, (current) =>
            current.restAlert?.id === id && current.timer
              ? { ...current, timer: { ...current.timer, status: 'completed' } }
              : current,
          );
          changed(owner!);
        }
        if (!due) wake = setTimeout(() => void tick(), Math.min(deadline - Date.now(), 2147483647));
        // Recheck claimed native requests once after a restart or return from settings.
        if (
          w.restAlert.status === 'claimed' &&
          (due || w.restAlert.mode === 'direct' || verified === id)
        )
          return;
        if (!due && w.restAlert.mode === 'system') {
          let dispatched = w.restAlert.status === 'claimed';
          // Native identifiers are stable across process restarts. Reconcile before retry.
          try {
            const permission = await inspectBefore(deadline, Notifications.getPermissionsAsync());
            if (!permission.granted || disposed || repo.active()?.restAlert?.id !== id)
              throw new Error('Indisponível');
            const existing = await inspectBefore(
              deadline,
              Notifications.getAllScheduledNotificationsAsync(),
            );
            if (disposed || repo.active()?.restAlert?.id !== id) return;
            if (Date.now() >= deadline) {
              retry = true;
              return;
            }
            // Persist ownership before dispatch. On restart a missing request can be repaired
            // only before its deadline. A dismissed notification must never replay through JS.
            if (w.restAlert.status === 'pending' && !repo.claimRest(w.id, id)) return;
            if (!existing.some((n) => n.identifier === prefix + id)) {
              dispatched = true;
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
                  ...(Platform.OS === 'android' ? { channelId: channel } : {}),
                },
              });
            }
            if (disposed || repo.active()?.restAlert?.id !== id) cancelRestNotification(id);
            else verified = id;
          } catch {
            // A pending ID has never been dispatched. A claimed ID may be owned by the OS.
            try {
              if (dispatched) await Notifications.cancelScheduledNotificationAsync(prefix + id);
              if (
                !disposed &&
                (Date.now() < deadline || repo.active()?.restAlert?.status === 'pending')
              ) {
                repo.change(w.id, (current) =>
                  current.restAlert?.id === id
                    ? { ...current, restAlert: { id, mode: 'direct', status: 'pending' } }
                    : current,
                );
                retry = true;
              }
            } catch {
              /* Uncertain native state: prefer no duplicate. */
            }
          }
        } else if (due && AppState.currentState === 'active') {
          // An overdue, unclaimed request from an earlier app may already be queued.
          if (w.restAlert.mode === 'system') {
            const scheduled = await Notifications.getAllScheduledNotificationsAsync();
            const delivered = await Notifications.getPresentedNotificationsAsync();
            if (
              scheduled.some((n) => n.identifier === prefix + id) ||
              delivered.some((n) => n.request.identifier === prefix + id)
            ) {
              repo.claimRest(w.id, id);
              return;
            }
          }
          if (disposed || AppState.currentState !== 'active') return;
          const claimed = repo.claimRest(w.id, id);
          if (claimed?.restAlert?.id === id && claimed.restAlert.status === 'claimed')
            await notifyDirect(id, () => !disposed && repo.active()?.restAlert?.id === id);
        }
      } catch {
        if (!disposed) wake = setTimeout(() => void tick(), 1000);
      } finally {
        running = false;
        if (!disposed && retry) {
          retry = false;
          void tick();
        }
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
      if (status === 'active') {
        verified = undefined;
        void tick();
      }
    });
    const unsubscribe = subscribeTraining((key) => {
      if (key === owner) void tick();
    });

    void tick();
    return () => {
      disposed = true;
      ownerInUse = undefined;
      unsubscribe();
      sub.remove();
      if (wake) clearTimeout(wake);
      // On logout or profile reset, remove this account's pending alert.
      if (previous) cancelRestNotification(previous);
      Notifications.setNotificationHandler(null);
    };
  }, [owner]);
}
