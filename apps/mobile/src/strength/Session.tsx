import { classification } from '../journey/rewards';
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Field, Title, row, useColors } from '../ui/kit';
import {
  clearRest,
  difference,
  setEffort,
  closeExercise,
  completeNext,
  currentExercise,
  editCompletedLog,
  latestLoad,
  nextSeries,
  pause,
  planCount,
  seconds,
  undoLast,
  validLoad,
  validReps,
  type ExerciseLog,
  type SetLog,
  type Template,
  type Workout,
  type WorkoutAction,
} from './model';
import { Actions, Choice, Expand } from './parts';
import { requestBackgroundAlerts } from './restAlerts';

export const clock = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
export const formatLog = (l: SetLog) =>
  [l.load ? l.load + ' kg' : '', l.reps ? l.reps + ' rep.' : 'Série concluída']
    .filter(Boolean)
    .join(' · ');
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function Preview({
  plan,
  history,
  begin,
  blocked,
}: {
  plan: Template;
  history: Workout[];
  begin: () => void;
  blocked: boolean;
}) {
  return (
    <>
      <Title>{plan.name}</Title>
      <Body>{plan.entries.length} exercícios · confira sua ficha antes de começar.</Body>
      {plan.entries.map((e) => {
        const last = latestLoad(history, e.exercise.id);
        return (
          <Card key={e.exercise.id}>
            <Body strong>{e.exercise.name}</Body>
            {!!e.minimum && <Body>Mínimo registrado na ficha · {e.minimum}</Body>}
            <Body>
              {planCount(e) === null ? 'Séries sem meta definida' : e.sets + ' séries'} ·{' '}
              {e.plannedReps?.trim() || 'Repetições não definidas'}
            </Body>
            <Body>
              {e.method}
              {e.rest ? ' · Descanso ' + e.rest + ' s' : ''}
            </Body>
            {!!e.protocol && <Body>{e.protocol}</Body>}
            <Body>
              {last
                ? 'Última carga: ' +
                  last.value +
                  ' kg · ' +
                  new Date(last.at).toLocaleDateString('pt-BR')
                : 'Sem carga registrada'}
            </Body>
          </Card>
        );
      })}
      <Button label="Iniciar treino" disabled={blocked || !plan.entries.length} onPress={begin} />
    </>
  );
}

export function Timer({
  workout,
  update,
}: {
  workout: Workout;
  update: (action: WorkoutAction) => void;
}) {
  const c = useColors();
  const now = useNow();
  const { rest, elapsed } = seconds(workout, Math.max(now, workout.started));
  return (
    <View style={{ padding: 12, alignItems: 'center', backgroundColor: c.paper }}>
      <Body>
        {workout.paused !== null ? 'Treino pausado' : 'Treino em andamento'} · {clock(elapsed)}
      </Body>
      <Text style={{ fontSize: 16, color: c.accent }}>
        {workout.restUntil && !rest ? 'Descanso concluído' : 'Descanso'}
      </Text>
      <Text
        accessibilityLabel={'Descanso ' + clock(rest)}
        style={{ fontSize: 48, color: c.ink, fontWeight: '800', fontVariant: ['tabular-nums'] }}
      >
        {clock(rest)}
      </Text>
      <Actions>
        <Choice
          label={workout.paused !== null ? 'Retomar' : 'Pausar'}
          onPress={() => {
            const expected = workout.paused;
            update((w) => (w.paused === expected ? pause(w, Date.now()) : w));
          }}
        />
        {!!rest && (
          <Choice
            label="Pular descanso"
            onPress={() => update((w) => (w.restUntil === workout.restUntil ? clearRest(w) : w))}
          />
        )}
      </Actions>
    </View>
  );
}

function EndExercise({
  previous,
  exercise,
  index,
  update,
  paused,
}: {
  previous?: string;
  exercise: ExerciseLog;
  index: number;
  update: (action: WorkoutAction) => void;
  paused: boolean;
}) {
  const [load, setLoad] = useState('');
  return (
    <>
      <Body strong>Encerrar exercício · {classification(exercise)}</Body>
      <Field
        label="Carga utilizada (kg, opcional)"
        value={load}
        keyboardType="decimal-pad"
        maxLength={9}
        editable={!paused}
        onChangeText={setLoad}
      />
      {difference(load, previous) && (
        <Body>Variação desde o registro anterior · {difference(load, previous)}</Body>
      )}
      <Body strong>Esforço percebido · opcional</Body>
      <Actions>
        {(['Leve', 'Moderado', 'Intenso'] as const).map((level) => (
          <Choice
            key={level}
            label={level}
            disabled={paused}
            selected={exercise.effort === level}
            onPress={() =>
              update((w) => setEffort(w, index, exercise.effort === level ? undefined : level))
            }
          />
        ))}
      </Actions>
      <Button
        label="Salvar carga e continuar"
        disabled={paused || !load || !validLoad(load)}
        onPress={() => update((w) => closeExercise(w, index, load, Date.now()))}
      />
      <Button
        quiet
        label="Continuar sem registrar carga"
        disabled={paused}
        onPress={() => update((w) => closeExercise(w, index, '', Date.now()))}
      />
    </>
  );
}
function LogDetails({
  exercise,
  index,
  update,
  paused,
}: {
  exercise: ExerciseLog;
  index: number;
  update: (action: WorkoutAction) => void;
  paused: boolean;
}) {
  return (
    <Expand name="Detalhes das séries (opcional)" detail="Repetições e cargas reais">
      {exercise.logs.map((log, j) =>
        log.done ? (
          <LogFields key={j} log={log} index={index} series={j} update={update} paused={paused} />
        ) : null,
      )}
    </Expand>
  );
}
function LogFields({
  log,
  index,
  series,
  update,
  paused,
}: {
  log: SetLog;
  index: number;
  series: number;
  update: (action: WorkoutAction) => void;
  paused: boolean;
}) {
  const [reps, setReps] = useState(log.reps),
    [load, setLoad] = useState(log.load);
  return (
    <View style={{ gap: 8 }}>
      <Body>Série {series + 1}</Body>
      <View style={row}>
        <View style={{ flex: 1 }}>
          <Field
            label="Repetições reais"
            value={reps}
            keyboardType="number-pad"
            maxLength={5}
            editable={!paused}
            onChangeText={setReps}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Carga da série (kg)"
            value={load}
            keyboardType="decimal-pad"
            maxLength={9}
            editable={!paused}
            onChangeText={setLoad}
          />
        </View>
      </View>
      <Button
        quiet
        label="Salvar detalhes"
        disabled={
          paused || !validReps(reps) || !validLoad(load) || (log.reps === reps && log.load === load)
        }
        onPress={() => update((w) => editCompletedLog(w, index, series, { reps, load }))}
      />
    </View>
  );
}
export function Session({
  workout: w,
  history,
  update,
  finish,
  discard,
}: {
  workout: Workout;
  history: Workout[];
  update: (action: WorkoutAction) => void;
  finish: () => void;
  discard: () => void;
}) {
  const c = useColors();
  const now = useNow();
  const [closing, setClosing] = useState<number | null>(null);
  const [requesting, setRequesting] = useState(false);
  const count = w.entries.flatMap((e) => e.logs).filter((l) => l.done).length;
  const index = currentExercise(w);
  const e = w.entries[index];
  const series = e ? nextSeries(e) : -1;
  const paused = w.paused !== null;
  const resting = seconds(w, now).rest > 0;
  const done = e?.logs.filter((l) => l.done).length ?? 0;
  const planned = e ? planCount(e) : null;
  const last = e ? latestLoad(history, e.exercise.id) : undefined;
  const close = !!e && (series < 0 || closing === index);
  return (
    <>
      <Body strong>
        {w.name} · {count} séries concluídas
      </Body>
      {e ? (
        <Card key={e.exercise.id}>
          <Body>
            Exercício {index + 1} de {w.entries.length}
          </Body>
          <Title>{e.exercise.name}</Title>
          <Body>
            {e.method} ·{' '}
            {e.plannedReps?.trim()
              ? e.plannedReps + ' rep. planejadas'
              : 'Repetições não definidas'}
          </Body>
          {!!e.protocol && <Body>{e.protocol}</Body>}
          {!!e.exercise.instructions && <Body>{e.exercise.instructions}</Body>}
          <Text
            accessibilityRole="text"
            style={{ fontSize: 34, fontWeight: '800', color: c.ink, textAlign: 'center' }}
          >
            {planned === null ? done : done + '/' + planned}
          </Text>
          <Body strong>Séries concluídas · {classification(e)}</Body>
          {!!e.minimum && <Body>Mínimo na ficha · {e.minimum}</Body>}
          {planned !== null && (
            <View
              accessible
              accessibilityLabel={done + ' de ' + planned + ' séries'}
              style={{ height: 10, borderRadius: 8, backgroundColor: c.soft }}
            >
              <View
                style={{
                  height: 10,
                  borderRadius: 8,
                  backgroundColor: c.accent,
                  width: `${Math.min(100, (done / planned) * 100)}%`,
                }}
              />
            </View>
          )}
          <Body>{last ? 'Última carga: ' + last.value + ' kg' : 'Sem carga anterior'}</Body>
          {close ? (
            <EndExercise
              previous={last?.value}
              key={index}
              exercise={e}
              index={index}
              update={update}
              paused={paused}
            />
          ) : (
            <>
              <Button
                label="Próxima série"
                disabled={paused || resting}
                onPress={() =>
                  update((current) =>
                    completeNext(current, index, series, Date.now(), randomUUID()),
                  )
                }
              />
              {done > 0 && (
                <Button
                  quiet
                  label="Encerrar exercício"
                  disabled={paused}
                  onPress={() => setClosing(index)}
                />
              )}
            </>
          )}
          {close && series >= 0 && (
            <Button
              quiet
              label="Voltar às séries"
              disabled={paused}
              onPress={() => setClosing(null)}
            />
          )}
          {series < 0 && planned !== null && (
            <Button
              quiet
              disabled={paused || resting}
              label="Registrar série adicional"
              onPress={() =>
                update((current) =>
                  completeNext(current, index, e.logs.length, Date.now(), randomUUID(), true),
                )
              }
            />
          )}
          {w.lastCompletion?.exercise === index && (
            <Button
              quiet
              label="Desfazer última série"
              disabled={paused}
              onPress={() => {
                const id = w.lastCompletion?.id;
                if (id) {
                  update((current) => undoLast(current, id));
                  setClosing(null);
                }
              }}
            />
          )}
          {done > 0 && <LogDetails exercise={e} index={index} update={update} paused={paused} />}
        </Card>
      ) : (
        <Card>
          <Body strong>Exercícios concluídos</Body>
          <Body>Confira os registros e finalize quando desejar.</Body>
        </Card>
      )}
      {w.entries
        .filter((item) => item.closed)
        .map((item) => {
          const i = w.entries.indexOf(item);
          return (
            <Expand
              key={item.exercise.id}
              name={'✓ ' + item.exercise.name}
              detail={item.logs.filter((l) => l.done).length + ' séries · ' + classification(item)}
            >
              <Body>
                {item.loadRecord ? item.loadRecord.value + ' kg' : 'Sem carga geral registrada'}
              </Body>
              <LogDetails exercise={item} index={i} update={update} paused={paused} />
            </Expand>
          );
        })}
      {w.entries
        .slice(index + 1)
        .filter((item) => !item.closed)
        .map((item) => (
          <Body key={item.exercise.id}>{item.exercise.name} · A seguir</Body>
        ))}
      <Button
        quiet
        disabled={requesting || resting}
        label={
          w.backgroundAlerts
            ? 'Desativar avisos na tela bloqueada'
            : 'Ativar avisos na tela bloqueada'
        }
        onPress={async () => {
          if (w.backgroundAlerts) {
            update((current) => ({ ...current, backgroundAlerts: false }));
            return;
          }
          setRequesting(true);
          const enabled = await requestBackgroundAlerts();
          if (enabled) update((current) => ({ ...current, backgroundAlerts: true }));
          else
            Alert.alert(
              'Avisos locais indisponíveis',
              'Os alertas de som e vibração continuam disponíveis com o aplicativo aberto.',
            );
          setRequesting(false);
        }}
      />
      <Button
        disabled={!count}
        label="Finalizar treino"
        onPress={() =>
          Alert.alert(
            'Finalizar treino?',
            'Apenas as séries concluídas serão salvas no histórico. Se quiser, registre as cargas antes de finalizar.',
            [{ text: 'Voltar' }, { text: 'Finalizar', onPress: finish }],
          )
        }
      />
      <Button
        quiet
        label="Descartar treino"
        onPress={() =>
          Alert.alert('Descartar treino?', 'Os registros desta sessão serão apagados.', [
            { text: 'Cancelar' },
            { text: 'Descartar', style: 'destructive', onPress: discard },
          ])
        }
      />
    </>
  );
}
