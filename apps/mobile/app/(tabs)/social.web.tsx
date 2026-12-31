import { ShareFicha, ReceivedFicha } from '../../src/social/ShareFicha.web';
import { usePrefs } from '../../src/journey/preferenceStore';
import { useSocialDraft } from '../../src/social/socialDraft';
import { FriendsFeed } from '../../src/social/FriendsFeed.web';
import { Groups } from '../../src/social/Groups.web';
import { community } from '../../src/social/communityApi';
import { Connect } from '../../src/social/Connect.web';
import { demo } from '../../src/features/demo';
import { remote, configured } from '../../src/data/remote';
import { Feed, Search, Avatar, SendImage, Photo } from '../../src/social/Community.web';
import { Choices, Expand } from '../../src/strength/parts';
import { trainingDatabase, useSession, cacheIdentity, readIdentity } from '../../src/features/session';
import { streakStore } from '../../src/journey/streak';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { status as cloudStatus } from '../../src/data/cloud';
import { Alert, Text, View } from 'react-native';
import { Flame, UsersRound } from 'lucide-react-native';
import { Body, Button, Card, Field, Screen, Title, useColors, row } from '../../src/ui/kit';
import {
  inbox,
  directChat,
  type ChatPreferences,
  type ReplyPreview,
  invitation,
  type PageMessage,
  request,
  enabled,
  forget,
  copyPrivateKey,
  type Action,
  type SocialState,
} from '../../src/social/client.web';

function MessageReport({ owner, pair, id }: { owner: string; pair: string; id: number }) {
  const [open, show] = useState(false);
  const [state, set] = useState<'ready'|'saving'|'done'|'error'>('ready');
  const reasons = { harassment: 'Assédio', inappropriate: 'Conteúdo inadequado', privacy: 'Privacidade', spam: 'Spam', other: 'Outro' };
  if (state === 'done') return <Body>Denúncia registrada.</Body>;
  if (!open) return <Button quiet label="Denunciar mensagem" onPress={() => show(true)} />;
  return <>
    <Body>Escolha um motivo para enviar a denúncia. A equipe recebe a referência, o texto e a identificação técnica da foto. O contato não será avisado. Para impedir novas mensagens, use Bloquear.</Body>
    {state === 'error' && <Body>Não foi possível confirmar. Tente novamente.</Body>}
    {Object.entries(reasons).map(([reason, label]) =>
      <Button key={reason} quiet disabled={state === 'saving'} label={label} onPress={async () => {
        set('saving');
        try { await community(owner, 'message_report', { pair, id, reason }); set('done'); }
        catch { set('error'); }
      }} />)}
    <Button quiet disabled={state === 'saving'} label="Cancelar denúncia" onPress={() => show(false)} />
  </>;
}

function Code({ value }: { value: string }) {
  const [copied, set] = useState(false);
  const c = useColors();
  return (
    <View>
      <Text selectable style={{ fontSize: 15, color: c.ink }}>
        {value}
      </Text>
      <Button
        quiet
        label={copied ? 'Copiado ✓' : 'Copiar código'}
        onPress={() =>
          navigator.clipboard
            ?.writeText(value)
            .then(() => set(true))
            .catch(() => Alert.alert('Selecione o código para copiar.'))
        }
      />
    </View>
  );
}
function confirm(label: string, detail: string, job: () => void) {
  Alert.alert(label, detail, [
    { text: 'Cancelar' },
    { text: label, style: 'destructive', onPress: job },
  ]);
}
function routeId(value?: string) {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase() : undefined;
}
export default function Social() {
  const { account, online } = useSession();
  const { aba, conversa, grupo, area, evento } = useLocalSearchParams<{
    aba?: string; conversa?: string; grupo?: string; area?: string; evento?: string;
  }>();
  const section = aba && ['Feed', 'Amigos', 'Grupos', 'Chats', 'Meu perfil'].includes(aba) ? aba : 'Amigos';
  const thread = section === 'Chats' ? routeId(conversa) : undefined;
  if (!online) return <Screen tab><Title>Social</Title><Body>Sem conexão. Consulte o Social quando voltar à internet.</Body></Screen>;
  return <AccountSocial key={account?.id + ':' + (thread ?? '')} owner={account?.id} section={section}
    thread={thread} group={routeId(grupo)} area={area} event={routeId(evento)} />;
}
function AccountSocial({ owner, section, thread, group, area, event }: {
  owner?: string; section: string; thread?: string; group?: string; area?: string; event?: string;
}) {
  const c = useColors();
  const router = useRouter();
  const select = (aba: string) => router.setParams({ aba, conversa: '', grupo: '', area: '', evento: '' });
  const open = useCallback((peer?: string) => router.setParams({ aba: 'Chats', conversa: peer ?? '', grupo: '', area: '', evento: '' }), [router]);
  const preferences = usePrefs(owner ?? '');
  const showGamification = !owner || demo || streakStore(trainingDatabase(), owner).gamificationEnabled();
  const [groupRefresh, refreshGroups] = useState(0);
  const [chat, setChat] = useState<ChatPreferences>();
  const [fichas, setFichas] = useState<number[]>([]);
  const [replies, setReplies] = useState<Record<string, ReplyPreview>>({});
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastTyping = useRef(0);
  useEffect(() => () => clearTimeout(typingTimer.current), []);
  const [invite] = useState(() => {
    try {
      return invitation(sessionStorage.getItem('kynex.invite') ?? location.hash);
    } catch {
      return '';
    }
  });
  const [data, set] = useState<SocialState | null>();
  const [name, setName] = useState(''),
    [code, setCode] = useState(invite);
  const { text: message, selection: reply, edit, prepare } = useSocialDraft(owner ?? '', 'direct', 'message', thread);
  const [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [adding, add] = useState(!!invite);
  const [login, toggle] = useState(false);
  const [secret, input] = useState('');
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<PageMessage[]>([]);
  const [more, setMore] = useState(true);

  const lock = useRef(false),
    seq = useRef(0);
  const friend = data?.friends.find((f) => f.id === thread && f.status === 'accepted');
  const run = useCallback(
    async (action: Action = 'state', peer?: string, value?: string, nonce?: string, confirmed?: () => void) => {
      if (lock.current || !enabled) return;
      const write = action !== 'state';
      if (write) {
        lock.current = true;
        wait(true);
      }
      const id = ++seq.current;
      try {
        const result = await request(action, peer, value, nonce);
        if (seq.current !== id) return;
        if (owner && !demo && result?.me && (action === 'avatar' || action === 'state'))
          cacheIdentity(owner, result.me.name, true, result.portrait);
        if (owner && !demo && action === 'delete') void readIdentity(owner);
        set(result);
        fail('');
        if (
          owner &&
          !demo &&
          result?.me &&
          !document.hidden &&
          (action === 'state' || action === 'send' || action === 'photo')
        ) {
          const accepted =
            thread && result.friends.some((f) => f.id === thread && f.status === 'accepted');
          const visible = accepted && peer === thread ? thread : undefined;
          void inbox(owner, visible, undefined, visible ? result.messages.at(-1)?.id : undefined)
            .then((page) => {
              if (id === seq.current) {
                setUnread(page.unread);
                setChat(page.chat);
                setFichas(old => Array.from(new Set([...old, ...(page.fichas ?? [])])));
                setReplies(old => ({ ...old, ...page.replies }));
                clearTimeout(typingTimer.current);
                setTyping(!!page.chat?.typingMs);
                if (page.chat?.typingMs) typingTimer.current = setTimeout(() => setTyping(false), page.chat.typingMs);
              }
            })
            .catch(() => {
              if (id === seq.current) fail('Não foi possível atualizar as leituras.');
            });
        }
        if (action === 'join')
          Alert.alert(
            'Acesso criado',
            'Guarde sua chave privada em Meu perfil. Para adicionar amigos, compartilhe o link de convite.',
          );
        if (action === 'send') confirmed?.();
        if (
          action === 'request' ||
          action === 'join' ||
          action === 'login' ||
          action === 'delete'
        ) {
          input('');
          setName('');
          toggle(false);
          if (action === 'request' || action === 'delete') {
            setCode('');
            add(false);
            sessionStorage.removeItem('kynex.invite');
          }
        }
        if (thread && !result?.friends.some((f) => f.id === thread && f.status === 'accepted')) {
          open(undefined);
        }
      } catch (e) {
        if (id === seq.current && thread && action === 'state') {
          set(undefined);
          setHistory([]);
        }
        if (id === seq.current)
          fail(
            e instanceof Error && e.name === 'Error'
              ? e.message
              : 'Sem conexão com o Social. Confira a internet e tente novamente.',
          );
      } finally {
        if (write) {
          lock.current = false;
          wait(false);
        }
      }
    },
    [thread, owner, open],
  );
  const signedIn = !!data?.me;
  useFocusEffect(
    useCallback(() => {
      void run('state', thread);
      const channel =
        !demo && signedIn && owner
          ? remote()
              .channel('social-' + owner)
              .on(
                'postgres_changes',
                {
                  event: '*',
                  schema: 'public',
                  table: 'social_signal',
                  filter: 'owner=eq.' + owner,
                },
                () => {
                  if (!document.hidden) { void run('state', thread); refreshGroups(v => v+1); }
                },
              )
              .subscribe(status => {
                if (status === 'SUBSCRIBED' && !document.hidden) { void run('state', thread); refreshGroups(v => v+1); }
              })
          : null;
      const onVisible = () => {
        if (!document.hidden && signedIn) { void run('state', thread); refreshGroups(v=>v+1); }
      };
      document.addEventListener('visibilitychange', onVisible);
      const timer = setInterval(
        () => {
          if (!document.hidden && signedIn) { void run('state', thread); refreshGroups(v=>v+1); }
        },
        demo ? 8000 : 30000,
      );
      return () => {
        document.removeEventListener('visibilitychange', onVisible);
        clearInterval(timer);
        if (channel) void remote().removeChannel(channel);
        if (!lock.current) seq.current++;
      };
    }, [run, thread, signedIn, owner]),
  );
  async function changeChat(action: 'reads' | 'indicate' | 'mute' | 'reply', payload: Record<string, unknown>, confirmed?: () => void) {
    if (!owner || !thread || lock.current) return;
    lock.current = true;
    wait(true);
    seq.current++;
    try {
      await directChat(owner, action, { pair: thread, ...payload });
      confirmed?.();
    } catch {
      fail('Não foi possível confirmar a alteração ou o envio. Tente novamente.');
      return;
    } finally {
      lock.current = false;
      wait(false);
    }
    void run('state', thread);
  }
  function button(label: string, action: Action, peer?: string, quiet = false) {
    return <Button label={label} disabled={busy} quiet={quiet} onPress={() => run(action, peer)} />;
  }
  const notice = error ? (
    <Card>
      <Text accessibilityRole="alert" style={{ color: c.error }}>
        {error}
      </Text>
      <Button quiet label="Atualizar" disabled={busy} onPress={() => run('state', thread)} />
    </Card>
  ) : null;
  if (!enabled)
    return (
      <Screen tab>
        <Title>Social</Title>
        <Body>O Social está indisponível nesta instalação.</Body>
      </Screen>
    );
  if (!data)
    return (
      <Screen tab>
        <Title>Social</Title>
        {notice}
        {thread && !!error && <Button quiet label="‹ Todas as conversas" onPress={() => open(undefined)} />}
        {data === undefined ? (
          !error && <Body>Carregando…</Body>
        ) : !demo ? (
          <Connect refresh={() => void run()} />
        ) : configured ? (
          <Card>
            <Body>
              Use sua conta KYNEX para ativar o Social ou vincular uma chave antiga. Abra Meu perfil
              e escolha Entrar na conta KYNEX.
            </Body>
          </Card>
        ) : (
          <>
            <Card style={{ backgroundColor: c.soft }}>
              <UsersRound color={c.accent} size={32} />
              <Title>Treine em companhia</Title>
              <Body>
                Converse com amigos e crie uma ofensiva em dupla. O descanso também conta.
              </Body>
            </Card>
            <Card>
              {login ? (
                <>
                  <Field
                    label="Chave pessoal"
                    secureTextEntry
                    value={secret}
                    onChangeText={input}
                    placeholder="Cole a chave que você guardou"
                  />
                  <Button
                    label="Entrar"
                    disabled={busy || !secret.trim()}
                    onPress={() => run('login', undefined, secret)}
                  />
                </>
              ) : (
                <>
                  <Field
                    label="Seu apelido no Social"
                    maxLength={24}
                    value={name}
                    onChangeText={setName}
                    placeholder="Use um apelido, sem dados pessoais"
                  />
                  <Body>
                    O Social é opcional. Apelido, amizades, conversas e confirmações ficam no
                    Supabase até a exclusão. Somente fotos e atividades que você compartilhar vão
                    para o Social. Rotas e notas permanecem neste aparelho.
                  </Body>
                  <Body>
                    Conecte-se só com quem você conhece. Não compartilhe informações pessoais ou de
                    saúde. Você pode bloquear, denunciar ou excluir seu perfil.
                  </Body>
                  <Body>
                    Use um dispositivo privado. Ao criar o perfil, guarde sua chave pessoal para
                    entrar de novo. Sem ela não há recuperação.
                  </Body>
                  <Button
                    label="Criar meu acesso"
                    disabled={busy || name.trim().length < 2}
                    onPress={() => run('join', undefined, name.trim())}
                  />
                </>
              )}
              <Button
                quiet
                disabled={busy}
                label={login ? 'Criar novo acesso' : 'Já tenho uma chave pessoal'}
                onPress={() => {
                  toggle(!login);
                  input('');
                  fail('');
                }}
              />
            </Card>
          </>
        )}
      </Screen>
    );
  if (friend) {
    const id = friend.id;
    const seen = new Set(data.messages.map((m) => m.id));
    const messages: PageMessage[] = [...data.messages]
      .reverse()
      .concat(history.filter((m) => !seen.has(m.id)));
    async function previous() {
      if (!owner || lock.current || !messages.length) return;
      lock.current = true;
      wait(true);
      const attempt = ++seq.current;
      try {
        const page = await inbox(owner, id, messages.at(-1)!.id);
        if (seq.current !== attempt) return;
        setHistory((old) => [...old, ...page.messages]);
        setFichas(old => Array.from(new Set([...old, ...(page.fichas ?? [])])));
        setReplies(old => ({ ...old, ...page.replies }));
        setMore(page.messages.length === 50);
        fail('');
      } catch {
        fail('Não foi possível carregar as mensagens anteriores.');
      } finally {
        lock.current = false;
        wait(false);
      }
    }
    return (
      <Screen tab>
        <Button
          label="‹ Todas as conversas"
          quiet
          disabled={busy}
          onPress={() => {
            open(undefined);
          }}
        />
        <Title>{friend.name}</Title>
        {owner && chat && <>
          <Button quiet disabled={busy} label={chat.muted ? 'Reativar avisos de mensagens' : 'Silenciar mensagens desta conversa'}
            onPress={() => void changeChat('mute', { enabled: !chat.muted })} />
          <Button quiet disabled={busy} label={chat.shareReads ? 'Ocultar minhas leituras' : 'Compartilhar minhas leituras'}
            onPress={() => void changeChat('reads', { enabled: !chat.shareReads })} />
          <Button quiet disabled={busy} label={chat.shareTyping ? 'Ocultar quando digito' : 'Compartilhar quando digito'}
            onPress={() => void changeChat('indicate', { enabled: !chat.shareTyping })} />
          <Body>Leitura e digitação são opcionais, apenas nesta amizade. Avisos de ofensiva são controlados separadamente.</Body>
        </>}
        {showGamification && data.streaks?.[id] != null && (
          <Body>Ofensiva informada hoje · {data.streaks[id]} dias</Body>
        )}
        <Avatar data={data.portraits?.[id]} />
        {notice}
        {showGamification && <Card style={{ backgroundColor: c.soft }}>
          <View style={row}>
            <Flame color={c.accent} />
            <Body strong>
              {friend.duo
                ? friend.days + (friend.days === 1 ? ' dia em dupla' : ' dias em dupla')
                : 'Ofensiva em dupla'}
            </Body>
          </View>
          {!demo ? (
            <Body>
              Após o aceite dos dois, a dupla conta automaticamente uma vez por dia de Brasília
              quando ambos sincronizam uma atividade válida. Ative a sincronização privada em Meu perfil para participar. Respeite o descanso.
            </Body>
          ) : (
            <Body>
              Cada um confirma o dia, inclusive no descanso. Se faltar uma confirmação até
              meia-noite de Brasília, a dupla recomeça do zero. Seu XP e sua ofensiva pessoal não
              mudam.
            </Body>
          )}
          {friend.duo ? (
            <>
              <Body>
                {friend.theirs ? 'Seu amigo já confirmou hoje.' : 'Sem confirmação de atividade do seu amigo.'}
              </Body>
              {friend.mine ? (
                <Body strong>Você já confirmou hoje ✓</Body>
              ) : demo ? (
                button('Confirmar meu dia', 'check', id)
              ) : (
                <>
                  <Body>{owner && cloudStatus(trainingDatabase(), owner).enabled
                    ? 'Aguardando atividade sincronizada. O registro offline conta ao sincronizar.'
                    : 'Sincronização privada desativada. A dupla não recebe a confirmação até você ativá-la.'}</Body>
                  <Button quiet label="Revisar sincronização" onPress={() => router.push('/perfil')} />
                </>
              )}
              <Button
                label="Encerrar ofensiva"
                quiet
                disabled={busy}
                onPress={() =>
                  confirm('Encerrar ofensiva', 'A sequência da dupla será zerada.', () =>
                    run('stop', id),
                  )
                }
              />
            </>
          ) : friend.asked ? (
            <>
              {friend.asked === 'received' ? (
                button('Aceitar ofensiva', 'agree', id)
              ) : (
                <Body>Convite enviado</Body>
              )}
              {button(friend.asked === 'sent' ? 'Cancelar convite' : 'Recusar', 'stop', id, true)}
            </>
          ) : (
            button('Criar ofensiva em dupla', 'propose', id)
          )}
        </Card>}
        <Card>
          <Body strong>Conversa privada</Body>
          {!data.messages.length && <Body>Envie a primeira mensagem.</Body>}
          {typing && <Text accessibilityLiveRegion="polite" style={{ color: c.muted }}>{friend.name} está digitando…</Text>}
          {!!reply && <>
            <Body>Respondendo à mensagem: {messages.find(m => String(m.id) === reply.id)?.body.slice(0, 100) ?? 'mensagem anterior'}</Body>
            <Button quiet disabled={busy} label="Cancelar resposta" onPress={() => edit({ selection: undefined })} />
          </>}
          <Field
            label="Mensagem"
            value={message}
            editable={!busy}
            onChangeText={(v) => {
              edit({ text: v });
              if (owner && chat?.shareTyping && v.trim() && Date.now() - lastTyping.current > 3000) {
                lastTyping.current = Date.now();
                void directChat(owner, 'typing', { pair: id }).catch(() => {});
              }
            }}
            maxLength={500}
          />
          <Button
            label="Enviar"
            disabled={busy || !message.trim()}
            onPress={() => {
              const attempt = prepare();
              if (attempt && reply) void changeChat('reply', { replyTo: Number(reply.id), body: message.trim(), nonce: attempt.nonce }, attempt.confirm);
              else if (attempt) void run('send', id, message.trim(), attempt.nonce, attempt.confirm);
            }}
          />
          {!reply && data.community && <SendImage key={id} peer={id} run={run} busy={busy} />}
          {!reply && !demo && owner && chat && <ShareFicha owner={owner} pair={id} friend={friend.name} busy={busy} refresh={() => void run('state', id)} />}
          {messages.map((m) => (
            <View
              key={m.id}
              style={{
                alignSelf: m.mine ? 'flex-end' : 'flex-start',
                backgroundColor: m.mine ? c.soft : c.bg,
                borderRadius: 16,
                padding: 12,
                maxWidth: '92%',
              }}
            >
              {!!replies[m.id] && <Body>Em resposta a {replies[m.id]?.mine ? 'você' : friend.name}: {replies[m.id]?.body}</Body>}
              {fichas.includes(m.id) && owner ? (
                <ReceivedFicha owner={owner} pair={id} message={m.id} />
              ) : m.photo || data.pictures?.includes(m.id) ? (
                <Photo peer={id} id={m.id} />
              ) : (
                <Body strong>{m.body}</Body>
              )}
              <Text style={{ color: c.muted, fontSize: 12 }}>
                {m.mine ? (chat?.seen != null && m.id <= chat.seen ? 'Você · lida' : 'Você · enviada') : friend.name} ·{' '}
                {new Date(m.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
              </Text>
              {!demo && owner && chat && <Button quiet disabled={busy} label="Responder" onPress={() => edit({ selection: { id: String(m.id), type: 'reply' } })} />}
              {!demo && owner && !m.mine && <MessageReport owner={owner} pair={id} id={m.id} />}
            </View>
          ))}
          {!demo && more && messages.length >= 50 && (
            <Button
              quiet
              disabled={busy}
              label="Carregar mensagens anteriores"
              onPress={previous}
            />
          )}
        </Card>
        <Card>
          <Button
            label="Remover amizade"
            quiet
            disabled={busy}
            onPress={() =>
              confirm(
                'Remover amizade',
                'A conversa e a ofensiva da dupla serão apagadas para ambos.',
                () => run('remove', id),
              )
            }
          />
          <Button
            label="Bloquear"
            quiet
            disabled={busy}
            onPress={() =>
              confirm('Bloquear', 'A conversa e novos pedidos serão bloqueados.', () =>
                run('block', id),
              )
            }
          />
          <Button
            label="Denunciar e bloquear"
            quiet
            disabled={busy}
            onPress={() =>
              confirm(
                'Denunciar e bloquear',
                'O responsável pelo teste poderá revisar esta conversa. O bloqueio é imediato.',
                () => run('report', id),
              )
            }
          />
        </Card>
      </Screen>
    );
  }
  return (
    <Screen tab>
      <Title>Social</Title>
      <Button quiet label="Notificações" onPress={() => router.push('/notificacoes')} />
      {notice}
      <Choices
        values={data.community ? ['Feed', 'Amigos', 'Grupos', 'Chats'] : ['Amigos', 'Chats']}
        value={section}
        pick={select}
      />
      {section === 'Feed' && data.community && (owner && !demo ? <FriendsFeed owner={owner} refresh={groupRefresh}/> : <Feed run={run} busy={busy} data={data} />)}
      {section === 'Grupos' && owner && <Groups owner={owner} refresh={groupRefresh} initialGroup={group}
        initialTab={area==='chat'||area==='feed'?area:undefined} event={area==='agenda'?event:undefined}
        navigate={id=>router.setParams({aba:'Grupos',grupo:id??'',area:'',evento:''})} />}
      {section === 'Chats' && (
        <>
          {!data.friends.some(f => f.status === 'accepted') && <Body>Nenhuma conversa disponível.</Body>}
          {data.friends.filter(f => f.status === 'accepted').map(f => (
            <Card key={f.id}>
              <Avatar data={data.portraits?.[f.id]} />
              <Body strong>{f.name}</Body>
              {!!unread[f.id] && <Body>{unread[f.id] === 100 ? '99+' : unread[f.id]} não lidas</Body>}
              <Button label="Abrir conversa" disabled={busy} onPress={() => {
                set({ ...data, messages: [] }); setHistory([]); setMore(true); open(f.id);
              }} />
            </Card>
          ))}
        </>
      )}
      {section === 'Amigos' && (
        <>
          <Card style={{ backgroundColor: c.soft }}>
            <UsersRound color={c.accent} size={28} />
            <Body strong>
              {data.me.name} · Amigos ({data.friends.filter((f) => f.status === 'accepted').length})
            </Body>
            <Button
              label={adding ? 'Fechar convites' : 'Adicionar amigos'}
              disabled={busy}
              onPress={() => {
                add(!adding);
                sessionStorage.removeItem('kynex.invite');
              }}
            />
          </Card>
          {adding && (
            <>
              <Card>
                <Body strong>Convite por link</Body>
                {!demo && !data.directory && <Body>Seu perfil está oculto. Novos pedidos por nome ou código estão bloqueados. Você pode permitir novos pedidos nas configurações do Social.</Body>}
                <Button disabled={!demo && !data.directory}
                  label="Compartilhar convite"
                  onPress={async () => {
                    const url = location.origin + '/social/#convite=' + data.me.code;
                    try {
                      if (navigator.share) await navigator.share({ title: 'KYNEX', url });
                      else {
                        await navigator.clipboard.writeText(url);
                        Alert.alert('Link copiado');
                      }
                    } catch (e) {
                      if ((e as Error).name !== 'AbortError')
                        Alert.alert('Use o código abaixo para convidar.');
                    }
                  }}
                />
                <Expand name="Usar código" detail="Alternativa ao link">
                  <Body>
                    Compartilhe apenas este código com seus amigos. Quem recebe pode pedir sua
                    amizade quando seu perfil estiver disponível para novos pedidos.
                  </Body>
                  <Code value={data.me.code} />
                </Expand>
                {!!invite && code === invite && (
                  <Body>
                    Convite recebido. Envie o pedido apenas se reconhecer quem compartilhou o link.
                  </Body>
                )}
                <Field label="Código de amizade do amigo" value={code} onChangeText={setCode} />
                <Button
                  label="Enviar pedido"
                  disabled={busy || !code.trim()}
                  onPress={() => run('request', code.trim())}
                />
              </Card>
              {data.community && <Search run={run} busy={busy} />}
            </>
          )}
          {!data.friends.length && !adding && (
            <Card>
              <Body strong>Suas amizades</Body>
              <Body>Convide alguém de confiança para conversar.</Body>
            </Card>
          )}
          {data.friends.map((f) => (
            <Card key={f.id}>
              <Avatar data={data.portraits?.[f.id]} />
              <Body strong>{f.name}</Body>
              {!!unread[f.id] && (
                <Body>{unread[f.id] === 100 ? '99+' : unread[f.id]} não lidas</Body>
              )}
              {showGamification && data.streaks?.[f.id] != null && (
                <Body>Ofensiva informada · {data.streaks[f.id]} dias</Body>
              )}
              {f.status === 'accepted' ? (
                <>
                  <Body>
                    {showGamification && f.duo
                      ? f.days + ' dias em dupla'
                      : showGamification && f.asked === 'received'
                        ? 'Convite para uma ofensiva'
                        : 'Amizade confirmada'}
                  </Body>
                  <Button
                    label="Abrir conversa"
                    disabled={busy}
                    onPress={() => {
                      set({ ...data, messages: [] });
                      setHistory([]);
                      setMore(true);
                      open(f.id);
                    }}
                  />
                </>
              ) : (
                <>
                  {f.incoming ? (
                    button('Aceitar amizade', 'accept', f.id)
                  ) : (
                    <Body>Pedido enviado</Body>
                  )}
                  {button(f.incoming ? 'Recusar' : 'Cancelar pedido', 'remove', f.id, true)}
                  {f.incoming && (
                    <Button
                      label="Bloquear"
                      quiet
                      disabled={busy}
                      onPress={() =>
                        confirm('Bloquear', 'Novos pedidos serão impedidos.', () =>
                          run('block', f.id),
                        )
                      }
                    />
                  )}
                </>
              )}
            </Card>
          ))}
          {button('Atualizar', 'state', undefined, true)}
        </>
      )}
      <Button quiet label="Configurações do Social" onPress={() => select(section === 'Meu perfil' ? 'Amigos' : 'Meu perfil')} />
      {section === 'Meu perfil' && (
        <>
          <Card>
            <Body strong>{data.me.name}</Body>
            {data.community && (
              <>
                <Avatar data={data.portrait} />
                <SendImage run={run} busy={busy} />
                {owner && (showGamification || data.sharedStreak != null) && (
                  <Button
                    quiet
                    disabled={busy}
                    label={
                      data.sharedStreak != null
                        ? 'Ocultar ofensiva de hoje'
                        : !demo && (!preferences.value.visible || preferences.pending || preferences.failed)
                          ? 'Configurar visibilidade da ofensiva'
                          : 'Mostrar ofensiva aos amigos hoje'
                    }
                    onPress={() => {
                      if (data.sharedStreak != null) {
                        void run('streak', undefined, '');
                        return;
                      }
                      if (!demo && (!preferences.value.visible || preferences.pending || preferences.failed)) {
                        router.push('/ofensiva');
                        return;
                      }
                      const n = streakStore(trainingDatabase(), owner).read().count;
                      confirm(
                        'Compartilhar ofensiva?',
                        n +
                          ' dias. Seus amigos verão apenas esse número até meia-noite em Brasília.',
                        () => void run('streak', undefined, String(n)),
                      );
                    }}
                  />
                )}
                {data.portrait && (
                  <Button
                    quiet
                    disabled={busy}
                    label="Remover foto"
                    onPress={() =>
                      confirm(
                        'Remover foto',
                        'A imagem sairá do seu perfil.',
                        () => void run('avatar', undefined, ''),
                      )
                    }
                  />
                )}
                <Body>Busca por usuário · {data.directory ? 'visível' : 'oculto'}</Body>
                <Button
                  quiet
                  disabled={busy}
                  label={data.directory ? 'Ocultar da busca' : 'Permitir busca pelo meu usuário'}
                  onPress={() => void run('directory', undefined, data.directory ? 'no' : 'yes')}
                />
              </>
            )}
          </Card>
          {demo && (
            <Card>
              <Body strong>Acesso em outro aparelho</Body>
              <Body>
                Guarde sua chave pessoal em um gerenciador de senhas. Ela dá acesso às conversas.
                Nunca envie a amigos.
              </Body>
              <Button
                quiet
                label="Copiar minha chave privada"
                onPress={() =>
                  copyPrivateKey()
                    .then(() =>
                      Alert.alert('Chave copiada', 'Guarde em segurança. Nunca compartilhe.'),
                    )
                    .catch(() => Alert.alert('Permita copiar no navegador e tente de novo.'))
                }
              />
            </Card>
          )}
          <Button
            quiet
            label={demo ? 'Excluir perfil social' : 'Apagar dados sociais e foto'}
            disabled={busy}
            onPress={() =>
              confirm(
                'Excluir perfil social',
                'Apaga foto da conta, publicações, amizades, mensagens, convites e ofensivas em dupla. Seus treinos serão mantidos.',
                () => {
                  select('Amigos');
                  void run('delete');
                },
              )
            }
          />
          {demo && (
            <Button
              quiet
              label="Sair do Social"
              disabled={busy}
              onPress={() =>
                confirm(
                  'Sair do Social',
                  'Guarde sua chave privada antes de sair. Ela é necessária para entrar novamente.',
                  () => {
                    seq.current++;
                    select('Amigos');
                    forget();
                    set(null);
                    setCode('');
                    setName('');
                    add(false);
                  },
                )
              }
            />
          )}
        </>
      )}
    </Screen>
  );
}
