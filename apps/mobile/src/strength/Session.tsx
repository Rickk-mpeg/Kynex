import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Body, Button, Field, row, useColors } from '../ui/kit';
import { blankSet, pause, progress, seconds, validSet, type SetLog, type Workout } from './model';
import { Actions, Choice, Expand } from './parts';

export const clock = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
export const formatLog = (l: SetLog) => (l.load ? l.load + ' kg · ' : '') + l.reps + ' rep.';
export function Timer({ workout, update }: { workout: Workout; update: (w: Workout) => void }) {
  const c = useColors();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const handle = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(handle);
  }, []);
  const { rest, elapsed } = seconds(workout, Math.max(now, workout.started));
  return (
    <View style={{ padding: 12, alignItems: 'center', backgroundColor: c.paper }}>
      <Body>
        {workout.paused ? 'Treino pausado' : 'Treino em andamento'} · {clock(elapsed)}
      </Body>
      <Text style={{ fontSize: 16, color: c.accent }}>
        {workout.restUntil && !rest ? 'Descanso concluído' : 'Descanso'}
      </Text>
      <Text
        style={{ fontSize: 48, color: c.ink, fontWeight: '800', fontVariant: ['tabular-nums'] }}
      >
        {clock(rest)}
      </Text>
      <Actions>
        <Choice
          label={workout.paused ? 'Retomar' : 'Pausar'}
          onPress={() => update(pause(workout, Date.now()))}
        />
        {!!rest && (
          <Choice
            label="Encerrar descanso"
            onPress={() => update({ ...workout, restUntil: null })}
          />
        )}
      </Actions>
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
  update: (w: Workout) => void;
  finish: () => void;
  discard: () => void;
}) {
  const count = w.entries.flatMap((e) => e.logs).filter((l) => l.done).length;
  return (
    <>
      <Body strong>
        {w.name} · {count} séries concluídas
      </Body>
      {w.entries.map((e, i) => {
        const previous = progress(history, e.exercise.id)[0];
        function edit(logs: SetLog[], restUntil = w.restUntil) {
          update({
            ...w,
            restUntil,
            entries: w.entries.map((item, index) => (index === i ? { ...item, logs } : item)),
          });
        }
        return (
          <Expand
            key={e.exercise.id}
            initial={!i}
            name={e.exercise.name}
            detail={e.method + ' · ' + e.logs.filter((l) => l.done).length + '/' + e.logs.length}
          >
            {!!e.protocol && <Body strong>{e.protocol}</Body>}
            {!!e.exercise.instructions && <Body>{e.exercise.instructions}</Body>}
            <Body>
              {previous
                ? 'Anterior · ' + previous.logs.map(formatLog).join(' / ')
                : 'Sem registro anterior'}
            </Body>
            {e.logs.map((log, index) => {
              const change = (patch: Partial<SetLog>, rest = w.restUntil) =>
                edit(
                  e.logs.map((l, j) => (j === index ? { ...l, ...patch } : l)),
                  rest,
                );
              const locked = !!w.paused || log.done;
              return (
                <View key={index} style={{ gap: 8 }}>
                  <Body strong>Série {index + 1}</Body>
                  <View style={row}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Carga (kg)"
                        placeholder="Opcional"
                        value={log.load}
                        editable={!locked}
                        maxLength={9}
                        keyboardType="decimal-pad"
                        onChangeText={(load) => change({ load })}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Repetições"
                        value={log.reps}
                        editable={!locked}
                        maxLength={5}
                        keyboardType="number-pad"
                        onChangeText={(reps) => change({ reps })}
                      />
                    </View>
                  </View>
                  <Button
                    disabled={!!w.paused || !validSet(log)}
                    quiet={log.done}
                    label={log.done ? '✓ Concluída · Desfazer' : 'Concluir série'}
                    onPress={() =>
                      change(
                        { done: !log.done },
                        !log.done && Number(e.rest) > 0 ? Date.now() + Number(e.rest) * 1000 : null,
                      )
                    }
                  />
                </View>
              );
            })}
            <Button
              quiet
              label="+ Série"
              disabled={!!w.paused}
              onPress={() => edit([...e.logs, blankSet()])}
            />
            {Number(e.rest) > 0 && <Body>Descanso configurado · {e.rest} s</Body>}
          </Expand>
        );
      })}
      <Button
        disabled={!count}
        label="Finalizar treino"
        onPress={() =>
          Alert.alert(
            'Finalizar treino?',
            'Apenas as séries concluídas serão salvas no histórico.',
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
