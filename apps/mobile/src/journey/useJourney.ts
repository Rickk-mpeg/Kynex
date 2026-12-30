import { timeline, tracks } from '../activity/repository';
import { plans } from '../personal/repository';
import { randomUUID } from 'expo-crypto';
import { streakStore } from './streak';
import { subscribeTraining } from '../data/trainingChanges';
import { useCallback, useState, useMemo } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { trainingDatabase } from '../features/session';
import { ledger } from './rewards';
import { derivedXp, levelFor, journeyRepository } from './model';
import { repository } from '../strength/model';
export function useJourney(owner?: string) {
  const [snapshot, refresh] = useState(() => ({ now: Date.now() }));
  const [error, setError] = useState('');
  useFocusEffect(
    useCallback(() => {
      if (!owner) return;
      function update(checkHistory = true) {
        const time = Date.now();
        try {
          const db = trainingDatabase();
          db.withTransactionSync(() => streakStore(db, owner!).advance(time, checkHistory));
          db.withTransactionSync(() => {
            plans(db, owner!, randomUUID).extend(time);
            ledger(db, owner!).reconcile(time);
          });
          setError('');
        } catch {
          setError(
            'Não foi possível atualizar as recompensas. Reabra esta tela para tentar novamente.',
          );
        }
        refresh({ now: time });
      }
      update();
      const unsubscribe = subscribeTraining((key) => {
        if (key === owner) update();
      });
      let timer: ReturnType<typeof setTimeout>;
      function schedule() {
        const d = new Date();
        timer = setTimeout(
          () => {
            update(false);
            schedule();
          },
          Math.min(
            60000,
            +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - Date.now() + 50,
          ),
        );
      }
      schedule();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') update();
      });
      return () => {
        clearTimeout(timer);
        unsubscribe();
        sub.remove();
      };
    }, [owner]),
  );
  // Keep the refresh identity even when two commits share the same millisecond.
  return useMemo(() => {
    if (!owner) return null;
    const { now } = snapshot;
    const db = trainingDatabase(),
      strength = repository(db, owner).journeyData(),
      journey = journeyRepository(db, owner),
      streak = streakStore(db, owner);
    const events = journey.events(),
      xp = derivedXp(strength.history, journey.xp());
    const daily = streak.read(now, events);
    return {
      daily,
      gamification: streak.gamificationEnabled(),
      now,
      error,
      events,
      xp,
      strength,
      activities: timeline(owner, strength.history, tracks(db, owner).history()),
      level: levelFor(xp.total),
      streak: daily.count,
    };
  }, [owner, snapshot, error]);
}
