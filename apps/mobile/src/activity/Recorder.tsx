import { useState, useRef, useCallback, useMemo } from 'react';
import { Alert, AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { trainingDatabase } from '../features/session';
import { changed } from '../data/trainingChanges';
import { streakStore } from '../journey/streak';
import { Body, Button, Card, Field, Title } from '../ui/kit';
import { Choices, Expand } from '../strength/parts';
import { clock } from '../strength/Session';
import { Route } from './Route';
import { acquire } from './preflight';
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
  if ('pointCount' in t && t.pointCount === 0) {
    return 'Manual · ' + clock(Math.floor(ms / 1000)) +
      (t.meters > 0 ? ' · ' + km(t.meters) : ' · Distância não informada');
  }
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
  const gamification = streakStore(trainingDatabase(), owner).gamificationEnabled();
  const [message, show] = useState('');
  return (
    <Expand
      name={item.sport + ' · ' + item.day.split('-').reverse().join('/')}
      detail={stats(item, item.elapsed)}
    >
      {item.pointCount === 0 ? (
        <Body>Atividade informada manualmente, sem rota GPS.</Body>
      ) : item.remote ? (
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
      {!item.valid && <Body>{gamification ? 'Registro parcial · sem XP.' : 'Registro parcial.'}</Body>}
    </Expand>
  );
}
function SavedRoute({ read }: { read: () => Track['points'] }) {
  const [points] = useState(read);
  return <Route points={points} />;
}
export function Recorder({ owner, done }: { owner: string; done: (id?: string) => void }) {
  const repo = useMemo(() => tracks(trainingDatabase(), owner), [owner]);
  const gamification = streakStore(trainingDatabase(), owner).gamificationEnabled();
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
  const [acquiring, seek] = useState(false);
  const [manual, enter] = useState(false);
  const [minutes, duration] = useState('');
  const [distance, measure] = useState('');
  const recording = t?.status === 'recording';
  const tracking = recording || acquiring;
  useFocusEffect(
    useCallback(() => {
      if (!tracking) return;
      let lastWrite = 0;
      const pause = (msg: string) => {
        seek(false);
        status(msg);
        if (ref.current?.status === 'recording')
          persist(transition(ref.current, 'paused', Date.now()));
      };
      const stop = acquire(watch, (p, initial) => {
        const current = ref.current;
        if (initial) {
          const track = current
            ? transition(current, 'recording', p.at)
            : begin(randomUUID(), sport, p.at);
          const first = sample(track, p);
          if (first === track) {
            pause('Posição desatualizada. Tente novamente.');
            return;
          }
          lastWrite = p.at;
          tick(Date.now());
          persist(first);
          seek(false);
          return;
        }
        if (current?.status !== 'recording') return;
        const next = sample(current, p);
        if (current === next) return;
        ref.current = next;
        set(next);
        if (p.at - lastWrite >= 5000) {
          persist(next);
          lastWrite = p.at;
        }
      }, status, pause);
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'background' || (state === 'inactive' && ref.current?.status === 'recording')) {
          stop();
          pause('Gravação pausada ao sair da tela.');
        }
      });
      const interval = setInterval(() => tick(Date.now()), 1000);
      return () => {
        stop();
        if (ref.current?.status === 'recording') pause('Gravação pausada ao sair da tela.');
        else seek(false);
        sub.remove();
        clearInterval(interval);
      };
    }, [tracking, persist, sport]),
  );
  if (!t)
    return (
      <>
        <Title>Ao ar livre</Title>
        {acquiring ? (
          <Body strong>{sport}</Body>
        ) : (
          <Choices values={sports} value={sport} pick={(v) => pick(v as Sport)} />
        )}
        {manual ? (
          <Card>
            <Body strong>Registrar {sport.toLowerCase()} sem GPS</Body>
            <Body>{gamification ? 'Informe a atividade encerrada agora. Sem rota, XP ou crédito na ofensiva.' : 'Informe a atividade encerrada agora. Sem rota GPS.'}</Body>
            <Field
              label="Duração em minutos inteiros"
              keyboardType="number-pad"
              value={minutes}
              onChangeText={duration}
              maxLength={4}
            />
            <Field
              label="Distância em km (opcional)"
              keyboardType="decimal-pad"
              value={distance}
              onChangeText={measure}
              maxLength={8}
            />
            {!!error && <Body>{error}</Body>}
            <Button label="Salvar registro manual" disabled={!minutes} onPress={() => {
              try {
                repo.manual(randomUUID(), sport, Date.now(), minutes.trim(), distance.trim());
              } catch {
                warn('Verifique a duração de 1 a 1440 minutos, a distância opcional e o armazenamento.');
                return;
              }
              changed(owner);
              done();
            }} />
            <Button quiet label="Voltar ao GPS" onPress={() => { warn(''); enter(false); }} />
          </Card>
        ) : (
          <Card>
            <Body strong>GPS em primeiro plano</Body>
            <Body>
              Mantenha esta tela aberta e desbloqueada. A gravação começa com o primeiro
              ponto preciso e pausa ao sair. A rota é privada por padrão.
            </Body>
            {!!signal && <Body>{signal}</Body>}
            {!!error && <Body>{error}</Body>}
            {acquiring ? (
              <Button quiet label="Cancelar busca" onPress={() => { seek(false); status(''); }} />
            ) : (
              <>
                <Button label={'Iniciar ' + sport.toLowerCase()} onPress={() => seek(true)} />
                <Button quiet label="Registrar sem GPS" onPress={() => enter(true)} />
              </>
            )}
          </Card>
        )}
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
            <Body>{gamification ? 'Registro parcial. A ofensiva exige pelo menos 1 minuto e 50 m com GPS.' : 'Registro parcial. A atividade será salva como registrada.'}</Body>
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
                done(t.id);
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
            label={acquiring ? 'Cancelar busca' : recording ? 'Pausar gravação' : 'Retomar gravação'}
            onPress={() => {
              if (acquiring) {
                seek(false);
                status('Busca cancelada.');
              } else if (recording) change('paused');
              else seek(true);
            }}
          />
          <Button quiet disabled={acquiring} label="Finalizar percurso" onPress={() => change('review')} />
        </>
      )}
      <Button
        quiet
        disabled={acquiring}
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
