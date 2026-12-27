import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Body, Card } from '../ui/kit';
import { enabled, request, type SocialState } from './client.web';

export function Challenge({ day }: { day: string }) {
  const [data, set] = useState<Pick<SocialState, 'friends' | 'challenge'>>();
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let open = true;
      request('state')
        .then((r) => {
          if (open && r?.challenge) set({ friends: r.friends, challenge: r.challenge });
        })
        .catch(() => {
          if (open) set(undefined);
        });
      return () => {
        open = false;
        set(undefined);
      };
    }, []),
  );
  const goals = data?.friends.flatMap((f) => {
    const goal = data.challenge?.[f.id];
    return goal && day >= goal.from && day <= goal.until
      ? [
          <Body key={f.id}>
            {f.name} · {goal.people}/2 publicaram esta semana
          </Body>,
        ]
      : [];
  });
  return goals?.length ? (
    <Card>
      <Body strong>Desafio em dupla · até domingo</Body>
      {goals}
    </Card>
  ) : null;
}
