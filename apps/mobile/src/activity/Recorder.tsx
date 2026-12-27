import { useState, useRef, useCallback, useMemo } from 'react';
import { Alert, AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { trainingDatabase } from '../features/session';
import { changed } from '../data/trainingChanges';
import { Body, Button, Card, Field, Title } from '../ui/kit';
import { Choices, Expand } from '../strength/parts';
import { clock } from '../strength/Session';
import { Route } from './Route';
import { watch } from './location';
import {
  elapsed,
  begin,
  sample,
  transition,
  sports,
  rate,
  qualifies,
  type Track,
  type Sport,
} from './track';
import { tracks, type Result } from './repository';

const km = (meters: number) => (meters / 1000).toFixed(2).replace('.', ',') + ' km';
function stats(t: Track | Result, ms: number) {
  return (
    km(t.meters) +
    ' · ' +
    clock(Math.floor(ms / 1000)) +
    ' · Média ' +
    rate(t.sport, (t.meters * 1000) / ms)
  );
}
export function SavedTrack({ owner, item }: { owner: string; item: Result }) {
  const [notes, write] = useState(item.notes);
  const repo = useMemo(() => tracks(trainingDatabase(), owner), [owner]);
  const [message, show] = useState('');
  return (
    <Expand
      name={item.sport + ' · ' + item.day.split('-').reverse().join('/')}
      detail={stats(item, item.elapsed)}
    >
      {item.remote ? (
        <Body>Rota privada no aparelho de origem.</Body>
      ) : (
        <SavedRoute read={() => repo.route(item.id)} />
      )}
      <Field
        label="Notas privadas"
        multiline
        maxLength={500}
        value={notes}
        onChangeText={(v) => {
          show('');
          write(v);
        }}
      />
      <Button
        quiet
        label="Salvar notas"
        onPress={() => {
          try {
            repo.edit(item.id, notes);
            changed(owner);
            show('Notas salvas.');
          } catch {
            show('Não foi possível salvar as notas.');
          }
        }}
      />
      {!!message && <Body>{message}</Body>}
      {!item.valid && <Body>Registro parcial · sem XP.</Body>}
    </Expand>
  );
}
function SavedRoute({ read }: { read: () => Track['points'] }) {
  const [points] = useState(read);
  return <Route points={points} />;
}
export function Recorder({ owner, done }: { owner: string; done: () => void }) {
  const repo = useMemo(() => tracks(trainingDatabase(), owner), [owner]);
  const [t, set] = useState(() => {
    const old = repo.current();
    return old?.status === 'recording' ? transition(old, 'paused', old.last) : old;
  });
  const ref = useRef(t);
  const [sport, pick] = useState<Sport>('Corrida');
  const [signal, status] = useState(t?.status === 'paused' ? 'Gravação recuperada em pausa.' : '');
  const [now, tick] = useState(Date.now);
  const [error, warn] = useState('');
  const persist = useCallback(
    (next: Track) => {
      ref.current = next;
      set(next);
      try {
        repo.checkpoint(next);
        warn('');
        return true;
      } catch {
        warn('Falha na gravação local. Mantenha esta tela aberta e tente novamente.');
        return false;
      }
    },
    [repo],
  );
  const recording = t?.status === 'recording';
  useFocusEffect(
    useCallback(() => {
      if (!recording) return;
      let live = true,
        stop: (() => void) | undefined;
      let lastWrite = Date.now();
      const pause = (msg: string) => {
        if (!live || ref.current?.status !== 'recording') return;
        status(msg);
        persist(transition(ref.current, 'paused', Date.now()));
      };
      const sub = AppState.addEventListener('change', (state) => {
        if (state !== 'active') pause('Gravação pausada ao sair da tela.');
      });
      const interval = setInterval(() => tick(Date.now()), 1000);
      status('Buscando sinal de GPS…');
      watch((p) => {
        const current = ref.current;
        if (!live || current?.status !== 'recording') return;
        status(
          p.accuracy > 40
            ? 'Sinal fraco · ponto ignorado'
            : 'Precisão GPS · ±' + Math.ceil(p.accuracy) + ' m',
        );
        const next = sample(current, p);
        if (current === next) {
          if (p.at < current.last) status('Aguardando uma posição atualizada.');
          return;
        }
        ref.current = next;
        set(next);
        if (!current.points.length || p.at - lastWrite >= 5000) {
          persist(next);
          lastWrite = p.at;
        }
      }, pause)
        .then((cancel) => {
          if (live) stop = cancel;
          else cancel();
        })
        .catch((e) => pause(e.message || 'GPS indisponível.'));
      return () => {
        pause('Gravação pausada ao sair da tela.');
        live = false;
        stop?.();
        sub.remove();
        clearInterval(interval);
      };
    }, [recording, persist]),
  );
  if (!t)
    return (
      <>
        <Title>Ao ar livre</Title>
        <Choices values={sports} value={sport} pick={(v) => pick(v as Sport)} />
        <Card>
          <Body strong>GPS em primeiro plano</Body>
          <Body>
            Mantenha esta tela aberta e desbloqueada. Ao sair, a gravação pausa. A rota fica só
            neste aparelho.
          </Body>
          <Button
            label={'Iniciar ' + sport.toLowerCase()}
            onPress={() => {
              if (!ref.current) persist(begin(randomUUID(), sport, Date.now()));
            }}
          />
        </Card>
      </>
    );
  const ms = elapsed(t, now),
    review = t.status === 'review';
  function change(state: Track['status']) {
    if (ref.current) persist(transition(ref.current, state, Date.now()));
  }
  return (
    <>
      <Title>
        {review ? 'Resumo · ' : ''}
        {t.sport}
      </Title>
      <Card>
        <Body strong>{review ? 'Percurso encerrado' : recording ? 'Gravando' : 'Em pausa'}</Body>
        {!review && <Body>{signal}</Body>}
        <Title>{km(t.meters)}</Title>
        <Body strong>
          {clock(Math.floor(ms / 1000))} · Média {rate(t.sport, (t.meters * 1000) / ms)}
        </Body>
        {recording && <Body>Agora · {rate(t.sport, now - t.last > 12000 ? null : t.speed)}</Body>}
        {t.points.some((p) => p.alt !== null) && (
          <Body>Ganho estimado · {Math.round(t.climb)} m</Body>
        )}
        <Route points={t.points} />
      </Card>
      {!!error && <Body>{error}</Body>}
      {review ? (
        <>
          <Field
            label="Notas privadas"
            value={t.notes}
            maxLength={500}
            multiline
            onChangeText={(notes) => {
              const next = { ...t, notes };
              ref.current = next;
              set(next);
            }}
            onBlur={() => {
              if (ref.current?.status === 'review') persist(ref.current);
            }}
          />
          {!qualifies(t) && (
            <Body>Registro parcial. A ofensiva exige pelo menos 1 minuto e 50 m com GPS.</Body>
          )}
          {!t.points.length && <Body>Retome para registrar um ponto antes de salvar.</Body>}
          <Button
            label="Salvar atividade"
            disabled={!t.points.length || ms < 1000}
            onPress={() => {
              if (!ref.current || !persist(t)) return;
              try {
                repo.save(t.id, t.notes);
                ref.current = undefined;
                changed(owner);
                done();
              } catch {
                warn('Não foi possível salvar. Tente novamente.');
              }
            }}
          />
          <Button quiet label="Voltar à pausa" onPress={() => change('paused')} />
        </>
      ) : (
        <>
          <Button
            label={recording ? 'Pausar gravação' : 'Retomar gravação'}
            onPress={() => change(recording ? 'paused' : 'recording')}
          />
          <Button quiet label="Finalizar percurso" onPress={() => change('review')} />
        </>
      )}
      <Button
        quiet
        label="Descartar percurso"
        onPress={() =>
          Alert.alert(
            'Descartar esta gravação?',
            'O tempo e os pontos desta rota serão apagados.',
            [
              { text: 'Cancelar' },
              {
                text: 'Descartar',
                style: 'destructive',
                onPress: () => {
                  try {
                    repo.discard(t.id);
                    ref.current = undefined;
                    set(undefined);
                    warn('');
                  } catch {
                    warn('Falha ao descartar.');
                  }
                },
              },
            ],
          )
        }
      />
    </>
  );
}
