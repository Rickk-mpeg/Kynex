import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Alert, Switch, Text, View } from 'react-native';
import { streakStore } from '../src/journey/streak';
import { wallet } from '../src/journey/wallet';
import { continuity, rules } from '../src/journey/continuity';
import { shiftDay } from '../src/journey/dates';
import { changed } from '../src/data/trainingChanges';
import { Actions, Choice } from '../src/strength/parts';
import { trainingDatabase, useSession } from '../src/features/session';
import { useJourney } from '../src/journey/useJourney';
import { Fire, Goal, SyncNote } from '../src/journey/StreakCard';
import { StreakSetup } from '../src/journey/StreakSetup';
import { StreakTimeline } from '../src/journey/StreakTimeline';
import { dayStatus, longest, statuses } from '../src/journey/streakCalendar';
import { Friends } from '../src/social/Friends';
import { Body, Button, Card, Screen, Title, useColors } from '../src/ui/kit';

const duration = (n: number) => n + (n === 1 ? ' dia' : ' dias');
const date = (value: string) => value.split('-').reverse().join('/');

export default function Streak() {
  const [selection, set] = useState<number[]>();
  const [message, show] = useState('');
  const router = useRouter();
  const c = useColors();
  const { account } = useSession();
  const data = useJourney(account?.id);
  if (!account || !data) return null;
  const d = data.daily;
  const latest = d.rules[0];
  const days: number[] = selection ?? (latest ? JSON.parse(latest.days) : []);
  const unlocked =
    !latest || (!!rules.changeAfter && d.today >= shiftDay(latest.created, rules.changeAfter));
  const status = dayStatus(d, d.today);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Button quiet label="‹ Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
        {data.gamification && <Choice label="AMIGOS" onPress={() => router.push('/ofensiva-amigos')} />}
      </View>
      <Title>Ofensiva</Title>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Body strong>Gamificação</Body>
            <Body>Exibir ofensivas, XP, recompensas e celebrações.</Body>
          </View>
          <Switch
            accessibilityLabel="Gamificação"
            value={data.gamification}
            onValueChange={enabled => {
              try {
                streakStore(trainingDatabase(), account.id).setGamification(enabled);
                changed(account.id);
              } catch {
                Alert.alert('Não foi possível salvar a preferência.');
              }
            }}
          />
        </View>
        <Body>Seu histórico, descanso e registros continuam preservados. Você pode voltar a exibir a gamificação quando quiser.</Body>
        {!data.gamification && <Body>Duplas e permissões sociais já aceitas continuam válidas até você alterá-las. Revise os avisos e a visibilidade nas preferências abaixo.</Body>}
      </Card>
      <StreakSetup owner={account.id} />
      {!!data.error && <Text accessibilityRole="alert" style={{ color: c.error }}>{data.error}</Text>}
      {data.gamification && (
        <>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Fire daily={d} size={72} />
            <Title>{duration(d.count)}</Title>
            <Body strong>{statuses[status]}</Body>
            {status === 'rest' || status === 'protected' || status === 'freeze' || status === 'blocker' ? (
              <Body>Você pode descansar hoje. Sua sequência está protegida.</Body>
            ) : status === 'pending' ? (
              <Body>Respeite seu ritmo. O descanso também faz parte da rotina.</Body>
            ) : null}
            <SyncNote owner={account.id} />
          </View>
          <Card>
            <Body strong>Maior sequência · {duration(longest(d))}</Body>
            <Body>Total de dias com atividade · {d.total}</Body>
            <StreakTimeline daily={d} />
          </Card>
          <Friends />
          <Card>
            <Body strong>Metas e marcos</Body>
            {!d.total && <Body>A primeira atividade válida inicia a sequência. Definir uma meta é opcional.</Body>}
            <Goal owner={account.id} daily={d} />
            {d.goals.map(g => g.completed && (
              <Body key={g.target}>Meta de {duration(g.target)} · {date(g.completed)}</Body>
            ))}
            {d.milestones.map(m => (
              <Body key={m.target}>Marco de {duration(m.target)} · {date(m.day)}</Body>
            ))}
          </Card>
        </>
      )}
      <Card>
        <Body strong>Dias protegidos</Body>
        <Body>Sábado e domingo já estão protegidos. Escolha até dois dias úteis.</Body>
        {!latest && (
          <Body>
            A primeira seleção vale hoje. {rules.changeAfter
              ? 'Você poderá alterar a seleção após ' + rules.changeAfter + ' dias.'
              : 'Revise antes de salvar. A troca de dias ainda não está disponível.'}
          </Body>
        )}
        <Actions>
          {['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map((name, i) => (
            <Choice
              key={name}
              label={name}
              selected={days.includes(i + 1)}
              disabled={!unlocked || (days.length >= 2 && !days.includes(i + 1))}
              onPress={() => {
                show('');
                set(days.includes(i + 1) ? days.filter(x => x !== i + 1) : [...days, i + 1]);
              }}
            />
          ))}
        </Actions>
        {unlocked ? (
          <Button
            label="Salvar dias protegidos"
            onPress={() => {
              try {
                continuity(trainingDatabase(), account.id).configure(days);
                changed(account.id);
                set(undefined);
                show('Dias protegidos salvos.');
              } catch {
                show('Não foi possível alterar os dias. Confira a configuração.');
              }
            }}
          />
        ) : (
          <Body>
            Seleção válida a partir de {date(latest.since)}.{' '}
            {rules.changeAfter ? 'Próxima alteração em ' +
              date(shiftDay(latest.created, rules.changeAfter)) + '.' : ''}
          </Body>
        )}
        {!!message && <Text accessibilityLiveRegion="polite" style={{ color: c.ink }}>{message}</Text>}
        <Body>
          Alterações valem no dia seguinte. Após a configuração, os dias protegidos prolongam
          a sequência iniciada. Descansos avulsos não mudam essa seleção.
        </Body>
        {rules.automatic && (
          <Body>
            A primeira falta do mês protege até três dias ativos, sem consumir fins de semana
            ou dias protegidos. Ao voltar, o congelamento termina. Cada bloqueio disponível
            pode cobrir uma falta posterior.
          </Body>
        )}
        {data.gamification && <Body>Bloqueios da loja · {wallet(trainingDatabase(), account.id).inventory('blocker')}/3</Body>}
        {data.gamification && !latest && (
          <Body>
            Bloqueios anteriores · {d.freezes}/3. Após configurar os dias, somente bloqueios
            da loja serão usados automaticamente. O saldo anterior ficará guardado.
          </Body>
        )}
        <Actions>
          {data.gamification && <Choice label="Loja de recompensas" onPress={() => router.push('/loja')} />}
          <Choice label="Abrir Agenda" onPress={() => router.push('/agenda')} />
        </Actions>
      </Card>
    </Screen>
  );
}
export { RouteError as ErrorBoundary } from '../src/ui/RouteError';
