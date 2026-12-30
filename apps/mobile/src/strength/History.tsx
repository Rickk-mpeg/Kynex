import { volume } from './insights';
import { SavedTrack } from '../activity/Recorder';
import { tracks, timeline } from '../activity/repository';
import { WorkoutPhoto } from '../photos/WorkoutPhoto';
import { confirmed, formatSets, totalReps } from './formatSets';
import { classification } from '../journey/rewards';
import { sessionDay } from '../journey/dates';
import { Image, View } from 'react-native';
import { photos } from '../photos/repository';
import { trainingDatabase } from '../features/session';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { Body, Card, useColors } from '../ui/kit';
import { difference, progress, seconds, type Template, type Workout } from './model';
import { Expand } from './parts';
import { clock } from './Session';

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
  const logs = w.entries.flatMap(confirmed);
  const reps = totalReps(w.entries);
  const v = volume(w);
  return (
    <Card>
      <Body strong>{w.name}</Body>
      {!!w.note && <Body>Nota privada do treino · {w.note}</Body>}
      {v.known > 0 && (
        <Body>
          Volume registrado · {v.kg} kg · {v.known}/{v.total} séries com dados
        </Body>
      )}
      {w.planName && (
        <Body>
          {w.planName} · versão {w.planRevision}
        </Body>
      )}
      <Body>
        {sessionDay(w).split('-').reverse().join('/')} ·{' '}
        {new Date(w.ended ?? w.started).toLocaleTimeString('pt-BR')} ·{' '}
        {clock(seconds(w, w.started).elapsed)}
      </Body>
      <Body>
        {logs.length} séries ·{' '}
        {logs.some((l) => l.seconds)
          ? 'Duração por série abaixo'
          : reps !== null
            ? reps + ' repetições'
            : 'Repetições não registradas em todas as séries'}
      </Body>
      {w.entries
        .filter((e) => e.logs.length || e.note)
        .map((e) => (
          <View key={e.exercise.id}>
            <Body strong>
              {e.exercise.name} · {e.method} · {classification(e)}
              {e.effort ? ' · ' + e.effort : ''}
            </Body>
            {!!e.protocol && <Body>{e.protocol}</Body>}
            {!!e.note && <Body>Nota privada · {e.note}</Body>}
            {!!e.logs.length && <Body>{formatSets(e)}</Body>}
            {e.loadRecord && (
              <Body>
                Carga do exercício: {e.loadRecord.value} kg ·{' '}
                {new Date(e.loadRecord.at).toLocaleString('pt-BR')}
              </Body>
            )}
          </View>
        ))}
      <WorkoutPhoto target={w.id} />
    </Card>
  );
}
export function LegacyPhotos({ owner, templates }: { owner: string; templates: Template[] }) {
  const repo = photos(trainingDatabase(), owner);
  const old = templates.flatMap((t) => {
    const uri = repo.uri(t.id);
    return uri ? [{ id: t.id, name: t.name, uri }] : [];
  });
  if (!old.length) return null;
  return (
    <Expand name="Fotos de fichas anteriores" detail="Arquivo local · somente leitura">
      {old.map((t) => (
        <View key={t.id}>
          <Body>{t.name}</Body>
          <Image
            accessibilityLabel={'Foto anterior · ' + t.name}
            source={{ uri: t.uri }}
            style={{ width: '100%', aspectRatio: 1 }}
            resizeMode="contain"
          />
        </View>
      ))}
    </Expand>
  );
}
export function History({ history, owner }: { history: Workout[]; owner: string }) {
  const runs = tracks(trainingDatabase(), owner).history();
  const all = timeline(owner, history, runs);
  const exercises = new Map(
    history.flatMap((w) =>
      w.entries.filter((e) => e.logs.length).map((e) => [e.exercise.id, e.exercise.name] as const),
    ),
  );
  if (!all.length) return <Body>Nenhuma atividade</Body>;
  return (
    <>
      <Body strong>
        {all.length} atividade(s) · {Math.floor(all.reduce((s, a) => s + a.duration, 0) / 60000)}{' '}
        min
      </Body>
      {(['Corrida', 'Caminhada', 'Pedal'] as const).map((sport) => {
        const list = runs.filter((r) => r.sport === sport);
        return list.length ? (
          <Body key={sport}>
            {sport} · {list.length} · {(list.reduce((s, t) => s + t.meters, 0) / 1000).toFixed(2)}{' '}
            km
          </Body>
        ) : null;
      })}
      {!!history.length && <Body strong>Evolução por exercício</Body>}
      {Array.from(exercises, ([id, name]) => {
        const series = progress(history, id).sort((a, b) => a.date - b.date);
        const refs = series.flatMap((s) => (s.reference ? [s.reference] : []));
        const best = series.reduce((max, s) => Math.max(max, s.load ?? 0), 0);
        const record = series.reduce((max, s) => Math.max(max, s.reps ?? 0), 0);
        const last = refs.at(-1),
          previous = refs.at(-2);
        return (
          <Expand key={id} name={name} detail={series.length + ' sessões'}>
            {best > 0 && <Body>Recorde de carga · {best} kg</Body>}
            {record > 0 && <Body>Mais repetições em uma sessão completa · {record}</Body>}
            {last && <Body strong>Última carga · {last.value} kg</Body>}
            {last && previous && (
              <Body>
                Anterior · {previous.value} kg · {difference(last.value, previous.value)}
              </Body>
            )}
            <Body>Da sessão mais antiga à mais recente.</Body>
            {series.some((s) => s.load !== null) && (
              <Graph
                label="Maior carga por sessão (kg)"
                values={series.flatMap((s) => (s.load === null ? [] : [s.load]))}
              />
            )}
            {series.some((s) => s.reps !== null) && (
              <Graph
                label="Total de repetições por sessão"
                values={series.flatMap((s) => (s.reps === null ? [] : [s.reps]))}
              />
            )}
            {series.map((s) => (
              <Body key={s.sessionId}>
                {s.day.split('-').reverse().join('/')}
                {s.reference
                  ? ' · ' +
                    new Date(s.reference.at).toLocaleTimeString('pt-BR') +
                    ' · Registro ' +
                    s.reference.value +
                    ' kg'
                  : ''}{' '}
                {s.load === null ? '' : ' · Máxima ' + s.load + ' kg'} ·{' '}
                {s.logs.some((l) => l.seconds)
                  ? s.logs.map((l) => (l.seconds ? l.seconds + ' s' : '—')).join(' / ')
                  : s.reps === null
                    ? 'Repetições não registradas em todas as séries'
                    : s.reps + ' rep.'}
              </Body>
            ))}
          </Expand>
        );
      })}
      <Body strong>Treinos finalizados</Body>
      {all.map((a) =>
        'track' in a ? (
          <SavedTrack key={a.id} owner={owner} item={a.track} />
        ) : (
          <Summary key={a.id} workout={a.workout} />
        ),
      )}
    </>
  );
}
