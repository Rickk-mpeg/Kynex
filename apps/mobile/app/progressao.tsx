import { useReducer, useState } from 'react';
import { Alert, View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { trainingDatabase, useSession } from '../src/features/session';
import { Body, Button, Card, Screen, Title, useColors, row } from '../src/ui/kit';
import { Expand } from '../src/strength/parts';
import { dayKey, weeklyDates, weekKey, sessionDay } from '../src/journey/dates';
import { ledger, validActivity } from '../src/journey/rewards';
import { useJourney } from '../src/journey/useJourney';
export default function Progress() {
  const { account } = useSession(),
    data = useJourney(account?.id),
    router = useRouter(),
    c = useColors();
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [limit, more] = useState(20);
  if (!data || !account) return null;
  const { xp, level, strength, events, now } = data;
  const today = dayKey(now),
    week = weekKey(today);
  const workout = strength.history.find((w) => sessionDay(w) === today && validActivity(w));
  const done = new Set(strength.history.filter(validActivity).map(sessionDay));
  const dates = Array.from(
    new Set([...strength.history.map(sessionDay), ...events.map((e) => e.date)]),
  )
    .filter((d) => d <= today)
    .sort()
    .reverse();
  const short = (date: string) => date.split('-').reverse().join('/');
  const safe = new Set(events.filter((e) => e.kind !== 'workout').map((e) => e.date));
  const review = (weekly: boolean) => {
    try {
      const store = ledger(trainingDatabase(), account.id);
      if (weekly) store.reviewWeek();
      else if (workout) store.review(workout.id);
      refresh();
    } catch {
      Alert.alert('Não foi possível salvar a revisão.');
    }
  };
  return (
    <Screen>
      <Button
        quiet
        label="Voltar"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <Title>Progressão</Title>
      {!!data.error && <Body>{data.error}</Body>}
      <Card>
        <Body strong>
          Nível {level.level} · {level.title}
        </Body>
        <Text style={{ fontSize: 34, fontWeight: '800', color: c.accent }}>{xp.total} XP</Text>
        <View
          accessible
          accessibilityLabel={level.current + ' de ' + level.need + ' XP'}
          style={{ height: 10, borderRadius: 6, backgroundColor: c.soft }}
        >
          <View
            style={{
              height: 10,
              borderRadius: 6,
              backgroundColor: c.accent,
              width: ((level.current / level.need) * 100 + '%') as `${number}%`,
            }}
          />
        </View>
        <Body>
          Faltam {level.need - level.current} XP para o nível {level.level + 1}.
        </Body>
      </Card>
      {workout && (
        <Expand name="Revisão do treino" detail={workout.name}>
          {workout.entries
            .filter((e) => e.logs.length)
            .map((e) => (
              <Body key={e.exercise.id}>
                {e.exercise.name} · {e.logs.length} séries
                {e.loadRecord ? ' · ' + e.loadRecord.value + ' kg' : ''}
              </Body>
            ))}
          {xp.entries.some((e) => e.id === 'review:' + today) ? (
            <Body>Revisão de hoje registrada</Body>
          ) : (
            <Button label="Concluir revisão do treino" onPress={() => review(false)} />
          )}
        </Expand>
      )}
      <Expand name="Revisão semanal" detail={'Semana de ' + short(week)}>
        {weeklyDates(new Date(now)).map((d) => {
          const key = dayKey(d);
          return (
            <Body key={key}>
              {d.toLocaleDateString('pt-BR', { weekday: 'short' })} ·{' '}
              {done.has(key)
                ? 'Atividade registrada'
                : events
                    .filter((e) => e.date === key)
                    .map((e) => e.title)
                    .join(', ') || 'Dia livre'}
            </Body>
          );
        })}
        {xp.entries.some((e) => e.id === 'weekly:' + week) ? (
          <Body>Revisão semanal registrada</Body>
        ) : xp.entries.some((e) => e.day && e.id.startsWith('day:') && weekKey(e.day) === week) ? (
          <Button label="Concluir revisão semanal" onPress={() => review(true)} />
        ) : (
          <Body>
            A revisão fica disponível na semana de uma atividade válida ou descanso registrado.
          </Body>
        )}
      </Expand>
      <Expand name="Ofensiva e escudos" detail={data.streak + ' dias de atividade'}>
        <Body>
          Dias livres, fins de semana, descanso e escudos protegem a sequência. Somente um treino
          planejado em dia útil encerrado sem registro ou proteção interrompe a contagem. Adicione
          escudos pela Agenda.
        </Body>
        {dates.length === 0 && <Body>Nenhum dia registrado.</Body>}
        {dates.map((d) => (
          <Body key={d}>
            {short(d)} ·{' '}
            {done.has(d)
              ? 'Atividade'
              : safe.has(d)
                ? 'Protegido'
                : strength.history.some((w) => sessionDay(w) === d)
                  ? 'Registro parcial'
                  : d === today
                    ? 'Planejado'
                    : [0, 6].includes(new Date(d + 'T12:00:00').getDay())
                      ? 'Fim de semana'
                      : 'Sem registro'}
          </Body>
        ))}
      </Expand>
      <Expand name="Regras de XP" detail="Como os pontos são calculados">
        <Body>
          Cadastro · 100 XP uma vez. Primeiro treino válido · 50 XP uma vez. A pontuação anterior à
          atualização é preservada sem bônus retroativo.
        </Body>
        <Body>
          Atividade válida ou descanso registrado · 40 XP por dia, uma vez. Para uma atividade
          válida, pelo menos um exercício atinge o mínimo informado. Sem mínimo, basta um registro.
          Carga, esforço e séries adicionais não mudam a pontuação.
        </Body>
        <Body>
          Revisão do treino · 10 XP por dia. Revisão semanal · 20 XP por semana. Semana respeitada ·
          100 XP após domingo, com planejamento prévio cumprido ou protegido e ao menos um descanso
          ou treino planejado registrado. Escudos sozinhos não geram pontos.
        </Body>
        <Body>
          O primeiro nível exige 100 XP e cada nível seguinte exige mais 50. Não há perda de XP por
          pausa ou redução de carga.
        </Body>
      </Expand>
      <Card>
        <Body strong>Extrato de XP</Body>
        {!xp.entries.length && <Body>Nenhuma recompensa registrada.</Body>}
        {xp.entries.slice(0, limit).map((e) => (
          <View
            key={e.id}
            style={[row, { borderTopWidth: 1, borderColor: c.soft, paddingTop: 10 }]}
          >
            <View style={{ flex: 1 }}>
              <Body strong>{e.reason}</Body>
              <Body>
                {short(e.day ?? dayKey(e.at))}
                {e.id.startsWith('routine:') && e.source ? ' · semana de ' + short(e.source) : ''}
              </Body>
            </View>
            <Text style={{ fontWeight: '700', color: c.accent }}>+{e.amount} XP</Text>
          </View>
        ))}
        {limit < xp.entries.length && (
          <Button quiet label="Mostrar mais" onPress={() => more(limit + 20)} />
        )}
      </Card>
    </Screen>
  );
}
