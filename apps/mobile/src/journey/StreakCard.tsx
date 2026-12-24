import { useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Pressable, Text, View } from 'react-native';
import { Flame } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Body, Card, useColors } from '../ui/kit';
import { Actions, Choice } from '../strength/parts';
import { trainingDatabase } from '../features/session';
import { changed } from '../data/trainingChanges';
import { flameColor } from './flameColors';
import { streakStore } from './streak';
import { useJourney } from './useJourney';
type Daily = ReturnType<ReturnType<typeof streakStore>['read']>;
export function Fire({
  daily: d,
  ignite = false,
  size = 48,
}: {
  daily: Daily;
  ignite?: boolean;
  size?: number;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!ignite) return;
    let disposed = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (disposed || reduced) return;
        scale.setValue(0.3);
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 4 }).start();
      })
      .catch(() => {});
    return () => {
      disposed = true;
      scale.stopAnimation();
    };
  }, [ignite, scale]);
  const color = d.count ? flameColor(d.count) : '#8895AA';
  return (
    <Animated.View
      accessible
      accessibilityLabel={
        d.active
          ? 'Ofensiva ativa hoje'
          : d.count
            ? 'Sequência preservada'
            : 'Ofensiva inativa hoje'
      }
      style={{ transform: [{ scale }] }}
    >
      <Flame size={size} color={color} fill={d.count ? color : 'transparent'} />
    </Animated.View>
  );
}
export function StreakCard({ daily, wide = false }: { daily: Daily; wide?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        'Ofensiva · ' +
        daily.count +
        (daily.count === 1 ? ' dia · ' : ' dias · ') +
        (daily.active ? 'ativa hoje' : daily.count ? 'sequência preservada' : 'inativa hoje')
      }
      style={wide ? undefined : { flex: 1 }}
      onPress={() => router.push('/ofensiva')}
    >
      <Card>
        <Fire daily={daily} size={30} />
        <Body strong>
          {daily.count}
          {daily.count === 1 ? ' dia' : ' dias'}
        </Body>
        <Body>Ofensiva</Body>
      </Card>
    </Pressable>
  );
}
export function Goal({
  daily: d,
  owner,
  night = false,
}: {
  daily: Daily;
  owner: string;
  night?: boolean;
}) {
  const c = useColors(),
    color = night ? '#EAFBFF' : c.ink;
  return (
    <View style={{ gap: 12 }}>
      {d.target > 0 && (
        <>
          <Text style={{ fontSize: 19, fontWeight: '700', color }}>
            {d.count}/{d.target} dias · {d.percent}%
          </Text>
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: d.percent }}
            style={{ flexDirection: 'row', gap: 4 }}
          >
            {Array.from({ length: 10 }, (_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 10,
                  borderRadius: 6,
                  overflow: 'hidden',
                  backgroundColor: night ? '#25465B' : c.soft,
                }}
              >
                <View
                  style={{
                    height: 10,
                    backgroundColor: '#FF872E',
                    width: (Math.max(0, Math.min(100, d.percent * 10 - i * 100)) +
                      '%') as `${number}%`,
                  }}
                />
              </View>
            ))}
          </View>
          <Text style={{ color }}>faltam {d.left} dias até a meta</Text>
        </>
      )}
      {d.options.length > 0 && (
        <>
          <Text style={{ color, fontWeight: '700' }}>
            {d.target ? 'Escolha a próxima meta' : 'Escolha sua meta'}
          </Text>
          <Actions>
            {d.options.map((n) => (
              <Choice
                key={n}
                label={n + ' dias'}
                onPress={() => {
                  try {
                    streakStore(trainingDatabase(), owner).select(n);
                    changed(owner);
                  } catch {
                    Alert.alert('Não foi possível salvar a meta. Tente novamente.');
                  }
                }}
              />
            ))}
          </Actions>
        </>
      )}
    </View>
  );
}
export function Ignition({ owner }: { owner: string }) {
  const data = useJourney(owner);
  const router = useRouter();
  if (!data?.daily.active) return null;
  return (
    <Card>
      <Fire daily={data.daily} ignite />
      <Body strong>Parabéns por mais um dia na ativa!</Body>
      <Body>
        {data.streak}
        {data.streak === 1 ? ' dia' : ' dias'} de ofensiva
      </Body>
      <Goal owner={owner} daily={data.daily} />
      {!data.daily.todayRule && (
        <Choice label="Configurar dias protegidos" onPress={() => router.push('/ofensiva')} />
      )}
    </Card>
  );
}
