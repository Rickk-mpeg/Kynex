import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { trainingDatabase } from '../features/session';
import { ledger } from './rewards';
import { derivedXp, levelFor, journeyRepository, streak } from './model';
import { repository } from '../strength/model';
export function useJourney(owner?: string) {
  const [{ now }, refresh] = useState(() => ({ now: Date.now() }));
  const [error, setError] = useState('');
  useFocusEffect(
    useCallback(() => {
      if (!owner) return;
      function update() {
        const time = Date.now();
        try {
          const db = trainingDatabase();
          db.withTransactionSync(() => ledger(db, owner!).reconcile(time));
          setError('');
        } catch {
          setError(
            'Não foi possível atualizar as recompensas. Reabra esta tela para tentar novamente.',
          );
        }
        refresh({ now: time });
      }
      update();
      const interval = setInterval(update, 60000);
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') update();
      });
      return () => {
        clearInterval(interval);
        sub.remove();
      };
    }, [owner]),
  );
  if (!owner) return null;
  const db = trainingDatabase(),
    strength = repository(db, owner).read(),
    journey = journeyRepository(db, owner);
  const events = journey.events(),
    xp = derivedXp(strength.history, journey.xp());
  return {
    now,
    error,
    events,
    xp,
    strength,
    level: levelFor(xp.total),
    streak: streak(strength.history, events, new Date(now)),
  };
}
