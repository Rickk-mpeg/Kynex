import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { enabled, request } from './client.web';
import { Button } from '../ui/kit';
export function Friends() {
  const router = useRouter();
  const [lines, set] = useState<string[]>(['Carregando…']);
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let active = true;
      request('state')
        .then((data) => {
          if (!active) return;
          const friends = data?.friends.filter((f) => f.status === 'accepted') ?? [];
          set(
            friends.length
              ? friends.map((f) => {
                  const count = data?.streaks?.[f.id];
                  return [
                    f.name,
                    count == null ? 'Ofensiva privada' : count + ' dias informados hoje',
                    f.duo ? f.days + ' dias em dupla' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                })
              : ['Adicione amigos no Social para acompanhar as ofensivas compartilhadas.'],
          );
        })
        .catch(() => {
          if (active) set(['Sem conexão. Abra o Social para tentar novamente.']);
        });
      return () => {
        active = false;
      };
    }, []),
  );
  if (!enabled)
    return <Text style={{ color: '#EBFAFF' }}>Social indisponível nesta instalação.</Text>;
  return (
    <>
      {lines.map((line, i) => (
        <Text key={i} style={{ color: '#EBFAFF', fontSize: 16 }}>
          {line}
        </Text>
      ))}
      <Button label="Abrir Social" onPress={() => router.navigate('/social')} />
    </>
  );
}
