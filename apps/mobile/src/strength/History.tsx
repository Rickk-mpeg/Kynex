import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { Body, Card, useColors } from '../ui/kit';
import { progress, seconds, type Workout } from './model';
import { Expand } from './parts';
import { clock, formatLog } from './Session';

function Graph({ values, label }: { values: number[]; label: string }) {
  const c = useColors();
  if (!values.length) return null;
  const peak = Math.max(1, ...values);
  const points = values.map(
    (v, i) => [8 + (284 * i) / Math.max(1, values.length - 1), 80 - (v / peak) * 70] as const,
  );
  return (
    <View accessible accessibilityLabel={label + ' · ' + values.join(', ')}>
      <Body strong>{label}</Body>
      <Svg height={94} width="100%" viewBox="0 0 300 94">
        <Polyline
          points={points.map((pair) => pair.join(',')).join(' ')}
          fill="none"
          stroke={c.accent}
          strokeWidth={3}
        />
        {points.map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={4} fill={c.accent} />
        ))}
      </Svg>
      <Body>{values.join('  →  ')}</Body>
    </View>
  );
}
export function Summary({ workout: w }: { workout: Workout }) {
  const logs = w.entries.flatMap((e) => e.logs);
  return (
    <Card>
      <Body strong>{w.name}</Body>
      <Body>
        {new Date(w.started).toLocaleString('pt-BR')} · {clock(seconds(w, w.started).elapsed)}
      </Body>
      <Body>
        {logs.length} séries ·{' '}
        {logs.every((l) => l.reps)
          ? logs.reduce((sum, l) => sum + Number(l.reps), 0) + ' repetições'
          : 'Repetições não registradas em todas as séries'}
      </Body>
      {w.entries
        .filter((e) => e.logs.length)
        .map((e) => (
          <View key={e.exercise.id}>
            <Body strong>
              {e.exercise.name} · {e.method}
            </Body>
            {!!e.protocol && <Body>{e.protocol}</Body>}
            <Body>{e.logs.map(formatLog).join(' / ')}</Body>
            {e.loadRecord && (
              <Body>
                Carga do exercício: {e.loadRecord.value} kg ·{' '}
                {new Date(e.loadRecord.at).toLocaleString('pt-BR')}
              </Body>
            )}
          </View>
        ))}
    </Card>
  );
}
export function History({ history }: { history: Workout[] }) {
  const exercises = new Map(
    history.flatMap((w) =>
      w.entries.filter((e) => e.logs.length).map((e) => [e.exercise.id, e.exercise.name] as const),
    ),
  );
  if (!history.length) return <Body>Nenhuma atividade</Body>;
  return (
    <>
      <Body strong>Evolução por exercício</Body>
      {Array.from(exercises, ([id, name]) => {
        const series = progress(history, id).reverse();
        return (
          <Expand key={id} name={name} detail={series.length + ' sessões'}>
            <Body>Da sessão mais antiga à mais recente. Cargas em branco são omitidas.</Body>
            <Graph
              label="Maior carga por sessão (kg)"
              values={series.flatMap((s) => (s.load === null ? [] : [s.load]))}
            />
            <Graph
              label="Total de repetições por sessão"
              values={series.flatMap((s) => (s.reps === null ? [] : [s.reps]))}
            />
            {series.map((s, i) => (
              <Body key={i}>
                {new Date(s.date).toLocaleDateString('pt-BR')} ·{' '}
                {s.load === null ? 'Sem carga registrada' : s.load + ' kg'} ·{' '}
                {s.reps === null
                  ? 'Repetições não registradas em todas as séries'
                  : s.reps + ' rep.'}
              </Body>
            ))}
          </Expand>
        );
      })}
      <Body strong>Treinos finalizados</Body>
      {history.map((w) => (
        <Summary key={w.id} workout={w} />
      ))}
    </>
  );
}
