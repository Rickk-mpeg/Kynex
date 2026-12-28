import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { configured, remote } from '../data/remote';
import { useCloud } from '../features/cloudSession';
import { useSession } from '../features/session';
import { Actions, Choice } from '../strength/parts';
import { Body, Button, Card, row, useColors } from '../ui/kit';
import { Avatar } from './Community.web';
import { request, type Pair, type SocialState } from './client.web';
import { community } from './communityApi';
import { accountScope } from './identity';
import { type Detail, duoStatus, groupPairs, untilBrasiliaMidnight } from './duos';

type Details = Record<string, Detail>;
type Snapshot = Pick<SocialState, 'friends' | 'portraits'> & { details?: Details };
type Change = 'propose' | 'agree' | 'cancel_duo' | 'end_duo' | 'mute_pair' | 'nudge';

function useDuos(owner: string, summary: boolean) {
  const [data, set] = useState<Snapshot | null>();
  const [error, fail] = useState('');
  const [notice, notify] = useState('');
  const [busy, wait] = useState(false);
  const serial = useRef(0);
  const writing = useRef(false);
  const run = useCallback(async (action?: Change, pair?: Pair, muted?: boolean) => {
    if (writing.current || owner !== accountScope()) return;
    const ticket = ++serial.current;
    const active = () => ticket === serial.current && owner === accountScope();
    writing.current = !!action;
    wait(true);
    fail('');
    if (action) notify('');
    try {
      let result;
      if (action && pair) {
        if (action === 'propose' || action === 'agree') {
          result = await request(action, pair.id);
          if (!result) throw Error();
        } else {
          await community(owner, action, { pair: pair.id, muted });
        }
        if (!active()) return;
        notify({
          nudge: 'Toque enviado a ' + pair.name + '.',
          mute_pair: muted ? 'Contato silenciado.' : 'Silenciamento desativado.',
          propose: 'Convite enviado.',
          agree: 'Dupla aceita.',
          cancel_duo: pair.asked === 'sent' ? 'Convite cancelado.' : 'Convite recusado.',
          end_duo: 'Dupla encerrada. A amizade continua.',
        }[action]);
      }
      const social = result ?? await request('state');
      if (!active()) return;
      if (!social) {
        set(null);
        return;
      }
      const { friends, portraits } = social;
      const details = friends.some(p => p.duo && p.status === 'accepted')
        ? await community<Details>(owner, 'duos').catch(() => undefined)
        : {};
      if (active()) set({ friends, portraits, details });
    } catch {
      if (active()) {
        set(undefined);
        fail('Não foi possível confirmar o estado das duplas. Atualize antes de tentar de novo.');
      }
    } finally {
      if (active()) {
        writing.current = false;
        wait(false);
      }
    }
  }, [owner]);

  useFocusEffect(useCallback(() => {
    set(undefined);
    notify('');
    void run();
    let delayed: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(delayed);
      if (!document.hidden) delayed = setTimeout(() => void run(), 250);
    };
    let midnight: ReturnType<typeof setTimeout>;
    const schedule = () => {
      midnight = setTimeout(() => {
        set(undefined);
        refresh();
        schedule();
      }, untilBrasiliaMidnight(new Date()));
    };
    schedule();
    document.addEventListener('visibilitychange', refresh);
    const channel = remote().channel('duos-' + owner + (summary ? '-summary' : '-full'))
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'social_signal', filter: 'owner=eq.' + owner,
      }, refresh).subscribe();
    return () => {
      serial.current++;
      writing.current = false;
      clearTimeout(delayed);
      clearTimeout(midnight);
      document.removeEventListener('visibilitychange', refresh);
      void remote().removeChannel(channel);
    };
  }, [run, owner, summary]));
  return { data, busy, notice, error, run };
}

function Participant({ pair, detail, avatar, busy, run }: {
  pair: Pair;
  detail?: Detail;
  avatar?: string;
  busy: boolean;
  run: ReturnType<typeof useDuos>['run'];
}) {
  const [expanded, expand] = useState(false);
  const [confirm, ask] = useState(false);
  const status = duoStatus(pair, detail);
  function action(label: string, op: Change, muted?: boolean) {
    return <Choice label={label} accessibleName={label + ' · ' + pair.name}
      disabled={busy} onPress={() => void run(op, pair, muted)} />;
  }
  return (
    <Card>
      <View style={row}>
        <Avatar data={avatar} />
        <View style={{ flex: 1 }}>
          <Body strong>{pair.name}</Body>
          {pair.duo && <Body>{pair.days}{pair.days === 1 ? ' dia' : ' dias'} em dupla</Body>}
        </View>
      </View>
      {pair.duo ? (
        <>
          <Body strong>{status.combined}</Body>
          <Body>Você · {status.mine}{'\n'}{pair.name} · {status.theirs}</Body>
          <Actions>
            {status.canNudge && action('Dar toque', 'nudge')}
            <Choice label={expanded ? 'Ocultar detalhes' : 'Detalhes'}
              accessibleName={'Detalhes de ' + pair.name} selected={expanded}
              onPress={() => { expand(!expanded); ask(false); }} />
          </Actions>
          {expanded && (
            <>
              {detail?.best != null && <Body>Maior sequência registrada nesta dupla · {detail.best} {detail.best === 1 ? 'dia' : 'dias'}</Body>}
              <Body>
                Apenas confirmações sincronizadas aparecem aqui. Descanso e proteção podem preservar
                a dupla sem somar atividade. O toque é opcional, no máximo uma vez por dia por dupla.
              </Body>
              {detail && action(detail.muted ? 'Reativar avisos do contato' : 'Silenciar avisos do contato',
                'mute_pair', !detail.muted)}
              {confirm ? (
                <>
                  <Body>Encerrar a dupla zera a sequência compartilhada e mantém a amizade.</Body>
                  <Actions>
                    {action('Confirmar encerramento', 'end_duo')}
                    <Choice label="Manter dupla" onPress={() => ask(false)} />
                  </Actions>
                </>
              ) : <Button label="Encerrar dupla" quiet disabled={busy} onPress={() => ask(true)} />}
            </>
          )}
        </>
      ) : (
        <Actions>
          {pair.asked === 'received' && action('Aceitar', 'agree')}
          {pair.asked ? action(pair.asked === 'received' ? 'Recusar' : 'Cancelar convite', 'cancel_duo')
            : action('Convidar para dupla', 'propose')}
        </Actions>
      )}
    </Card>
  );
}

function Duos({ owner, summary }: { owner: string; summary: boolean }) {
  const router = useRouter();
  const c = useColors();
  const cloud = useCloud(owner);
  const { data, busy, notice, error, run } = useDuos(owner, summary);
  const grouped = groupPairs(data?.friends ?? []);
  const sections = [
    ['Duplas ativas', grouped.active, 'Você ainda não tem uma dupla ativa.'],
    ['Convites recebidos', grouped.received, 'Nenhum convite recebido.'],
    ['Convites enviados', grouped.sent, 'Nenhum convite enviado.'],
    ['Amigos disponíveis', grouped.available, 'Nenhum outro amigo disponível para convidar.'],
  ] as const;
  return (
    <>
      {!!notice && <Text accessibilityLiveRegion="polite" style={{ color: c.accent }}>{notice}</Text>}
      {!!error && <Text accessibilityRole="alert" style={{ color: c.error }}>{error}</Text>}
      {!data && busy && <Body>Consultando duplas…</Body>}
      {data === null && (
        <>
          <Body>Vincule o Social à sua conta para formar uma dupla.</Body>
          {!summary && <Button label="Vincular Social" onPress={() => router.push('/social')} />}
        </>
      )}
      {data && (
        <>
          {!!grouped.active.length && !cloud.enabled && (
            <>
              <Body>Sincronização privada desativada. Registros locais ficam fora da dupla.</Body>
              {!summary && <Button quiet label="Revisar sincronização" onPress={() => router.push('/perfil')} />}
            </>
          )}
          {!!grouped.active.length && cloud.enabled &&
            !!(cloud.pending || cloud.running || cloud.conflicts || cloud.failures) && (
              <Body>Sincronização pendente. Os registros deste aparelho podem ainda não aparecer.</Body>
            )}
          {!data.details && <Body>Proteções e toques indisponíveis no momento.</Body>}
          {summary ? (
            <>
              {!grouped.active.length && <Body>Nenhuma dupla ativa.</Body>}
              {grouped.active.slice(0, 4).map(p => (
                <Body key={p.id}>{p.name} · {duoStatus(p, data.details?.[p.id]).combined}</Body>
              ))}
              {!!grouped.received.length && <Body>Convites recebidos · {grouped.received.length}</Body>}
              <Button label="Gerenciar duplas" onPress={() => router.push('/ofensiva-amigos')} />
            </>
          ) : !data.friends.some(p => p.status === 'accepted') ? (
            <>
              <Body>Você ainda não tem amizades aceitas.</Body>
              <Button label="Encontrar amigos no Social" onPress={() => router.push('/social')} />
            </>
          ) : sections.map(([title, list, empty]) => (
            <View key={title} style={{ gap: 12 }}>
              <Text accessibilityRole="header" style={{ fontWeight: '700', fontSize: 20, color: c.ink }}>
                {title} · {list.length}
              </Text>
              {!list.length && <Body>{empty}</Body>}
              {list.map(pair => <Participant key={pair.id} pair={pair} detail={data.details?.[pair.id]}
                avatar={data.portraits?.[pair.id]} busy={busy} run={run} />)}
            </View>
          ))}
        </>
      )}
      {(!summary || !!error) && <Button label="Atualizar duplas" quiet disabled={busy} onPress={() => void run()} />}
    </>
  );
}

function Access({ summary = false }: { summary?: boolean }) {
  const { account, online } = useSession();
  const owner = account?.id;
  if (!configured || !owner || owner === 'demo-local')
    return <Body>Entre com uma conta KYNEX para usar as duplas.</Body>;
  if (!online) return <Body>Sem conexão. As duplas serão atualizadas quando a internet voltar.</Body>;
  return <Duos key={owner} owner={owner} summary={summary} />;
}

export function Friends() {
  return <Card><Body strong>Duplas de hoje</Body><Access summary /></Card>;
}

export function DuoManager() {
  return (
    <>
      <Body>
        A dupla acende quando as duas pessoas sincronizam uma atividade válida no mesmo dia de
        Brasília. Respeite o descanso. Só o estado do dia é compartilhado.
      </Body>
      <Access />
    </>
  );
}
