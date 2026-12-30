import { volume, alternatives, substitute } from './insights';
import type { Preferences } from '../personal/profile';
import { weighted, timed } from './modality';
import { control, deadline, type Control } from './restTimer';
import { confirmed, formatSets } from './formatSets';
import { classification } from '../journey/rewards';
import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';
import { Platform, AppState, Alert, Text, View, ScrollView } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Field, Title, row, useColors } from '../ui/kit';
import {
  difference,
  setEffort,
  closeExercise,
  completeNext,
  currentExercise,
  editCompletedLog,
  latestLoad,
  nextSeries,
  maxNoteLength,
  noteExercise,
  noteWorkout,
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
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    const sub = AppState.addEventListener('change', () => setNow(Date.now()));
    return () => {
      sub.remove();
      clearInterval(id);
    };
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
              {timed(e.exercise)
                ? e.plannedSeconds
                  ? e.plannedSeconds + ' s'
                  : 'Duração livre'
                : e.plannedReps?.trim() || 'Repetições não definidas'}
            </Body>
            <Body>
              {e.method}
              {' · Descanso ' + (e.rest || '60') + ' s'}
            </Body>
            {!!e.protocol && <Body>{e.protocol}</Body>}
            {weighted(e.exercise) && (
              <Body>
                {last
                  ? 'Última carga: ' +
                    last.value +
                    ' kg · ' +
                    new Date(last.at).toLocaleDateString('pt-BR')
                  : 'Sem carga registrada'}
              </Body>
            )}
          </Card>
        );
      })}
      <Button
        label="Iniciar primeira série"
        disabled={blocked || !plan.entries.length}
        onPress={begin}
      />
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
  const frozen = workout.timer?.status === 'paused';
  function press(action: Control) {
    const expected = workout.timer?.completionId;
    update((w) =>
      w.timer?.completionId === expected && w.restUntil === workout.restUntil
        ? control(w, action, Date.now(), randomUUID())
        : w,
    );
  }
  return (
    <View style={{ padding: 8, alignItems: 'center', backgroundColor: c.paper }}>
      <Body>
        {workout.paused !== null ? 'Treino pausado' : 'Treino em andamento'} · {clock(elapsed)}
      </Body>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, color: c.accent }}>
        {frozen
          ? 'Descanso pausado'
          : deadline(workout) && !rest
            ? 'Descanso concluído'
            : 'Descanso'}
      </Text>
      <Text
        accessibilityLabel={'Descanso ' + clock(rest)}
        style={{ fontSize: 40, color: c.ink, fontWeight: '800', fontVariant: ['tabular-nums'] }}
      >
        {clock(rest)}
      </Text>
      <ScrollView
        horizontal
        style={{ flexGrow: 0, maxWidth: '100%' }}
        contentContainerStyle={{ gap: 8 }}
      >
        <Choice
          label={workout.paused !== null ? 'Retomar' : 'Pausar'}
          onPress={() => {
            const apply = () =>
              update((w) =>
                w.paused === workout.paused && w.restUntil === workout.restUntil
                  ? pause(w, Date.now())
                  : w,
              );
            if (rest)
              Alert.alert(
                'Pausar o treino?',
                'A pausa do treino encerra este descanso. Para preservar o tempo restante, use Pausar descanso.',
                [{ text: 'Voltar' }, { text: 'Pausar treino', onPress: apply }],
              );
            else apply();
          }}
        />
        {workout.paused === null &&
          (rest ? (
            <>
              <Choice
                label={frozen ? 'Retomar descanso' : 'Pausar descanso'}
                onPress={() => press(frozen ? 'resume' : 'pause')}
              />
              <Choice label="−15 s" onPress={() => press('-')} />
              <Choice label="+15 s" onPress={() => press('+')} />
              <Choice label="Pular descanso" onPress={() => press('skip')} />
            </>
          ) : (
            <Choice label="Iniciar descanso" onPress={() => press('start')} />
          ))}
      </ScrollView>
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
      {weighted(exercise.exercise) && (
        <Field
          label="Carga utilizada (kg, opcional)"
          value={load}
          keyboardType="decimal-pad"
          maxLength={9}
          editable={!paused}
          onChangeText={setLoad}
        />
      )}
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
      {weighted(exercise.exercise) && (
        <Button
          label="Salvar carga e continuar"
          disabled={paused || !load || !validLoad(load)}
          onPress={() => update((w) => closeExercise(w, index, load, Date.now()))}
        />
      )}
      <Button
        quiet
        label={weighted(exercise.exercise) ? 'Continuar sem registrar carga' : 'Concluir exercício'}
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
          <LogFields
            exercise={exercise}
            key={j}
            log={log}
            index={index}
            series={j}
            update={update}
            paused={paused}
          />
        ) : null,
      )}
    </Expand>
  );
}
function LogFields({
  exercise,
  log,
  index,
  series,
  update,
  paused,
}: {
  log: SetLog;
  exercise: ExerciseLog;
  index: number;
  series: number;
  update: (action: WorkoutAction) => void;
  paused: boolean;
}) {
  const time = timed(exercise.exercise);
  const original = time ? (log.seconds ?? '') : log.reps;
  const [reps, setReps] = useState(original),
    [load, setLoad] = useState(log.load);
  return (
    <View style={{ gap: 8 }}>
      <Body>Série {series + 1}</Body>
      <View style={row}>
        <View style={{ flex: 1 }}>
          <Field
            label={time ? 'Duração real (s)' : 'Repetições reais'}
            value={reps}
            keyboardType="number-pad"
            maxLength={5}
            editable={!paused}
            onChangeText={setReps}
          />
        </View>
        {weighted(exercise.exercise) && (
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
        )}
      </View>
      <Button
        quiet
        label="Salvar detalhes"
        disabled={
          paused || !validReps(reps) || !validLoad(load) || (original === reps && log.load === load)
        }
        onPress={() =>
          update((w) =>
            editCompletedLog(w, index, series, time ? { seconds: reps } : { reps, load }),
          )
        }
      />
    </View>
  );
}
// Only the pinned clock repaints continuously. The exercise form needs one update
// when rest expires, plus a fresh check after the OS resumes the application.
function useResting(workout: Workout) {
  const end = deadline(workout);
  const subscribe = useCallback(
    (notify: () => void) => {
      if (end === null) return () => {};
      let timer: ReturnType<typeof setTimeout>;
      const schedule = () => {
        clearTimeout(timer);
        const delay = end - Date.now();
        if (delay > 0) timer = setTimeout(schedule, Math.min(delay, 2147483647));
        notify();
      };
      schedule();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') schedule();
      });
      return () => {
        clearTimeout(timer);
        sub.remove();
      };
    },
    [end],
  );
  return useSyncExternalStore(subscribe, () => seconds(workout, Date.now()).rest > 0);
}
function PrivateNote({ label, value = '', save }: {
  label: string;
  value?: string;
  save: (note: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <Expand name={label} detail={value ? 'Nota registrada' : 'Opcional'}>
      <Field label={label} value={draft} onChangeText={setDraft} maxLength={maxNoteLength} multiline />
      <Button quiet label="Salvar nota" disabled={draft === value} onPress={() => save(draft)} />
    </Expand>
  );
}

export function Session({
  workout: w,
  history,
  update,
  finish,
  discard,
  preferences,
}: {
  preferences?: Preferences;
  workout: Workout;
  history: Workout[];
  update: (action: WorkoutAction) => void;
  finish: () => void;
  discard: () => void;
}) {
  const c = useColors();
  const [closing, setClosing] = useState<number | null>(null);
  const [requesting, setRequesting] = useState(false);
  const v = volume(w);
  const count = v.total;
  const backups = preferences ? alternatives(w, preferences) : [];
  const index = currentExercise(w);
  const e = w.entries[index];
  const series = e ? nextSeries(e) : -1;
  const paused = w.paused !== null;
  const resting = useResting(w);
  const done = e ? confirmed(e).length : 0;
  const planned = e ? planCount(e) : null;
  const last = e ? latestLoad(history, e.exercise.id) : undefined;
  const close = !!e && (series < 0 || closing === index);
  return (
    <>
      <Body strong>
        {w.name} · {count} séries concluídas
      </Body>
      {v.known > 0 && (
        <Body>
          Volume · {v.kg} kg em {v.known} séries com carga e repetições
        </Body>
      )}
      {e ? (
        <Card key={e.exercise.id}>
          <Body>
            Exercício {index + 1} de {w.entries.length}
          </Body>
          <Title>{e.exercise.name}</Title>
          {preferences && backups.length > 0 && (
            <Expand name="Trocar exercício" detail="Só neste treino · séries registradas ficam no exercício original">
              {backups.map((x) => (
                <Button
                  key={x.id}
                  label={x.name + ' · ' + x.equipment}
                  quiet
                  onPress={() =>
                    update((current) => substitute(current, preferences, index, e.exercise.id, x))
                  }
                />
              ))}
            </Expand>
          )}
          <Body>
            {e.method} ·{' '}
            {timed(e.exercise)
              ? e.plannedSeconds
                ? e.plannedSeconds + ' s'
                : 'Duração livre'
              : e.plannedReps?.trim()
                ? e.plannedReps + ' rep. planejadas'
                : done
                  ? formatSets(e)
                  : 'Repetições não definidas'}
          </Body>
          {!!done && (timed(e.exercise) || !!e.plannedReps?.trim()) && <Body>{formatSets(e)}</Body>}
          {!!e.protocol && <Body>{e.protocol}</Body>}
          <PrivateNote
            label="Nota privada do exercício"
            value={e.note}
            save={(note) => update((current) => noteExercise(current, index, e.exercise.id, note))}
          />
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
          {weighted(e.exercise) && (
            <Body>{last ? 'Última carga: ' + last.value + ' kg' : 'Sem carga anterior'}</Body>
          )}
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
                    current.entries[index]?.exercise.id === e.exercise.id
                      ? completeNext(current, index, series, Date.now(), randomUUID())
                      : current,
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
      {w.entries.map((item, i) => {
        if (!item.closed) return null;
        return (
          <Expand
            key={item.exercise.id}
            exerciseId={item.exercise.id}
            name={'✓ ' + item.exercise.name}
            detail={formatSets(item) + ' · ' + classification(item)}
          >
            {(weighted(item.exercise) || item.loadRecord) && (
              <Body>
                {item.loadRecord ? item.loadRecord.value + ' kg' : 'Sem carga geral registrada'}
              </Body>
            )}
            <LogDetails exercise={item} index={i} update={update} paused={paused} />
            <PrivateNote
              label="Nota privada do exercício"
              value={item.note}
              save={(note) => update((current) => noteExercise(current, i, item.exercise.id, note))}
            />
          </Expand>
        );
      })}
      {w.entries
        .slice(index + 1)
        .filter((item) => !item.closed)
        .map((item) => (
          <Body key={item.exercise.id}>{item.exercise.name} · A seguir</Body>
        ))}
      <PrivateNote
        label="Nota privada do treino"
        value={w.note}
        save={(note) => update((current) => noteWorkout(current, note))}
      />
      {Platform.OS === 'web' && (
        <Body>
          Som e vibração dependem do navegador. Com a tela bloqueada ou em segundo plano, os alertas
          podem atrasar.
        </Body>
      )}
      <Button
        quiet
        disabled={requesting || resting || paused}
        label={
          Platform.OS === 'web'
            ? w.backgroundAlerts
              ? 'Desativar notificações do navegador'
              : 'Ativar notificações do navegador'
            : w.backgroundAlerts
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
          if (enabled)
            update((current) =>
              current.paused === null && !seconds(current, Date.now()).rest
                ? { ...current, backgroundAlerts: true }
                : current,
            );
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
