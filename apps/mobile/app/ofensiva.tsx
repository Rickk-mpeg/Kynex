import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StatusBar, ScrollView, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../src/features/session';
import { useJourney } from '../src/journey/useJourney';
import { Fire, Goal } from '../src/journey/StreakCard';
import { Choice } from '../src/strength/parts';
const ink = '#EBFAFF',
  cyan = '#5EEAF0',
  pink = '#FF69BA';
export default function Streak() {
  const [friends, open] = useState(false),
    router = useRouter(),
    { account } = useSession(),
    data = useJourney(account?.id);
  if (!account || !data) return null;
  const d = data.daily;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#061826' }}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={{
          width: '100%',
          alignSelf: 'center',
          maxWidth: 600,
          padding: 20,
          gap: 20,
        }}
      >
        <Pressable
          accessibilityRole="button"
          style={{ minHeight: 48, justifyContent: 'center' }}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        >
          <Text style={{ color: cyan, fontSize: 18 }}>‹ Voltar</Text>
        </Pressable>
        <View style={{ flexDirection: 'row' }}>
          {['PESSOAL', 'AMIGOS'].map((v, i) => {
            const active = friends === !!i;
            return (
              <Pressable
                key={v}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => open(!!i)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  minHeight: 48,
                  borderBottomWidth: 3,
                  borderColor: active ? pink : '#214152',
                }}
              >
                <Text style={{ color: active ? cyan : ink, fontWeight: '800', letterSpacing: 1 }}>
                  {v}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {friends ? (
          <Text style={{ color: ink }}>Em breve</Text>
        ) : (
          <>
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Fire daily={d} size={108} />
              <Text style={{ color: ink, fontWeight: '900', fontSize: 40 }}>
                {d.count}
                {d.count === 1 ? ' dia' : ' dias'}
              </Text>
              <Text style={{ color: cyan }}>
                {d.active ? 'Ofensiva ativa hoje' : 'Ofensiva inativa hoje'}
              </Text>
            </View>
            <View style={{ padding: 20, borderRadius: 24, gap: 12, backgroundColor: '#103044' }}>
              {!d.total && (
                <Text style={{ color: ink }}>
                  Ao concluir o primeiro treino válido, escolha sua meta.
                </Text>
              )}
              <Goal owner={account.id} daily={d} night />
              <Text style={{ color: ink }}>Total de dias com atividade · {d.total}</Text>
              <Text style={{ color: pink }}>Bloqueios de ofensiva · {d.freezes}/3</Text>
              <Text style={{ color: ink }}>
                Descanso, pausas protegidas e fins de semana preservam a sequência. Respeite seus
                limites. Cada bloqueio cobre uma falta passada. A revisão semanal repõe até um
                bloqueio.
              </Text>
              <Choice label="Abrir Agenda" onPress={() => router.push('/agenda')} />
            </View>
            <Text style={{ color: cyan, fontSize: 20, fontWeight: '700' }}>Histórico</Text>
            {d.goals
              .filter((g) => g.completed)
              .map((g) => (
                <Text style={{ color: ink }} key={g.target}>
                  Meta alcançada · {g.target} dias
                </Text>
              ))}
            {d.milestones.map((m) => (
              <Text style={{ color: pink }} key={m.target}>
                Marco · {m.target} dias
              </Text>
            ))}
            {d.protectedDays
              .filter((e) => e.date <= d.today)
              .map((e) => (
                <Text key={e.id} style={{ color: ink }}>
                  {e.date.split('-').reverse().join('/')} ·{' '}
                  {e.kind === 'rest' ? 'Descanso' : 'Protegido'}
                </Text>
              ))}
            {!!data.error && <Text style={{ color: pink }}>{data.error}</Text>}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
export { RouteError as ErrorBoundary } from '../src/ui/RouteError';
