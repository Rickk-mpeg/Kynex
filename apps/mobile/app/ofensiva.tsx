import { Friends } from '../src/social/Friends';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Platform, StatusBar, ScrollView, Text, View, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { wallet } from '../src/journey/wallet';
import { continuity, rules } from '../src/journey/continuity';
import { shiftDay } from '../src/journey/dates';
import { changed } from '../src/data/trainingChanges';
import { Actions, Choice } from '../src/strength/parts';
import { trainingDatabase, useSession } from '../src/features/session';
import { useJourney } from '../src/journey/useJourney';
import { Fire, Goal } from '../src/journey/StreakCard';
const ink = '#EBFAFF',
  cyan = '#5EEAF0',
  pink = '#FF69BA';
export default function Streak() {
  const [selection, set] = useState<number[]>();
  const [friends, open] = useState(false),
    router = useRouter(),
    { account } = useSession(),
    data = useJourney(account?.id);
  if (!account || !data) return null;
  const d = data.daily;
  const latest = d.rules[0];
  const days: number[] = selection ?? (latest ? JSON.parse(latest.days) : []);
  const unlocked =
    !latest || (!!rules.changeAfter && d.today >= shiftDay(latest.created, rules.changeAfter));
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
                onPress={() =>
                  i && Platform.OS === 'web' ? router.navigate('/social') : open(!!i)
                }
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
          <Friends />
        ) : (
          <>
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Fire daily={d} size={108} />
              <Text style={{ color: ink, fontWeight: '900', fontSize: 40 }}>
                {d.count}
                {d.count === 1 ? ' dia' : ' dias'}
              </Text>
              <Text style={{ color: cyan }}>
                {d.active
                  ? 'Ofensiva ativa hoje'
                  : d.count
                    ? 'Sequência preservada'
                    : 'Ofensiva inativa hoje'}
              </Text>
            </View>
            <View style={{ padding: 20, borderRadius: 24, gap: 12, backgroundColor: '#103044' }}>
              {!d.total && (
                <Text style={{ color: ink }}>
                  Escolha sua meta. O primeiro treino válido inicia a sequência.
                </Text>
              )}
              <Goal owner={account.id} daily={d} night />
              <Text style={{ color: ink }}>Total de dias com atividade · {d.total}</Text>
              <Text style={{ color: cyan }}>
                Dias protegidos · sábado e domingo + até dois dias úteis
              </Text>
              {!latest && (
                <Text style={{ color: ink }}>
                  {rules.changeAfter
                    ? 'Você poderá alterar a seleção após ' + rules.changeAfter + ' dias.'
                    : 'Revise antes de salvar. A troca de dias ainda não está disponível.'}{' '}
                  Descansos avulsos não protegem novos dias úteis.
                </Text>
              )}
              <Actions>
                {['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map((name, i) => (
                  <Choice
                    key={name}
                    label={name}
                    selected={days.includes(i + 1)}
                    disabled={!unlocked || (days.length >= 2 && !days.includes(i + 1))}
                    onPress={() =>
                      set(days.includes(i + 1) ? days.filter((x) => x !== i + 1) : [...days, i + 1])
                    }
                  />
                ))}
              </Actions>
              {unlocked ? (
                <Choice
                  label="Salvar dias protegidos"
                  onPress={() => {
                    try {
                      continuity(trainingDatabase(), account.id).configure(days);
                      changed(account.id);
                    } catch {
                      Alert.alert('Não foi possível alterar os dias.');
                    }
                  }}
                />
              ) : (
                <Text style={{ color: ink }}>
                  Seleção válida a partir de {latest?.since.split('-').reverse().join('/')}.{' '}
                  {latest && rules.changeAfter
                    ? 'Próxima alteração em ' +
                      shiftDay(latest.created, rules.changeAfter).split('-').reverse().join('/') +
                      '.'
                    : ''}
                </Text>
              )}
              <Text style={{ color: ink }}>
                Alterações passam a valer no dia seguinte. Dias protegidos contam na sequência. Só
                uma atividade concluída conta como treino.
              </Text>
              {rules.automatic && (
                <Text style={{ color: cyan }}>
                  A primeira falta do mês ativa até três dias ativos de proteção, sem gastar
                  sábados, domingos ou dias protegidos. Ao voltar, o congelamento termina. Depois,
                  cada bloqueio da loja cobre uma falta.
                </Text>
              )}
              <Text style={{ color: pink }}>
                Bloqueios da loja · {wallet(trainingDatabase(), account.id).inventory('blocker')}/3
              </Text>
              {!latest && (
                <Text style={{ color: ink }}>
                  Bloqueios anteriores · {d.freezes}/3. Após configurar os dias, somente bloqueios
                  da loja serão usados automaticamente. O saldo anterior ficará guardado.
                </Text>
              )}
              <Choice label="Loja de recompensas" onPress={() => router.push('/loja')} />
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
            {Array.from(d.states.values())
              .filter((day) => day.state !== 'idle')
              .slice(-31)
              .reverse()
              .map(({ day, state }) => (
                <Text key={day} style={{ color: ink }}>
                  {day.split('-').reverse().join('/')} ·{' '}
                  {
                    {
                      activity: 'Atividade concluída',
                      protected: 'Protegido',
                      freeze: 'Congelado',
                      blocker: 'Bloqueio usado',
                      lost: 'Sequência perdida',
                      idle: '',
                    }[state]
                  }
                </Text>
              ))}
            {d.protectedDays
              .filter((e) => e.date <= d.today && !d.states.has(e.date))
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
