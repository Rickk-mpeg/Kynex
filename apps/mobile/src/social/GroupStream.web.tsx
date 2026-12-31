import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button, Card, Field, row, useColors } from '../ui/kit';
import { Choices, Choice, Actions } from '../strength/parts';
import { Avatar, Pixels } from './Community.web';
import { prepareGroupImage } from './groupMedia';
import { community } from './communityApi';
import { useSocialDraft } from './socialDraft';
import { accountScope } from './identity';
import { trainingDatabase } from '../features/session';
import { timeline, tracks } from '../activity/repository';
import { repository } from '../strength/model';

type Item = {
  id: number; body: string; at: string; username: string; avatar: string | null; mine: boolean;
  reply?: { id: number; body: string; username: string };
  photo: boolean; activity?: string | null; reactionCount?: number; reacted?: boolean;
};
type Kind = 'message' | 'post' | 'comment';
type Selection = { id: string; type: string };
const failure = 'Não foi possível confirmar com o servidor. Atualize ou tente novamente.';
const labels = { harassment: 'Assédio', inappropriate: 'Conteúdo inadequado', spam: 'Spam', privacy: 'Privacidade', other: 'Outro' };
type Reason = keyof typeof labels;

function RecordedActivity({ owner, selection, choose }: { owner: string; selection?: Selection; choose: (item?: Selection) => void }) {
  const [items] = useState(() => {
    try {
      const db = trainingDatabase();
      return timeline(owner, repository(db, owner).journeyData().history, tracks(db, owner).history()).filter(a => a.valid).slice(0, 30);
    } catch { return []; }
  });
  return <View style={{ gap: 8 }}>
    <Body strong>Atividade opcional</Body>
    <Body>Escolha apenas se quiser compartilhar a modalidade. Nenhum horário, rota, distância, dado de saúde ou nota privada será enviado.</Body>
    <Choice label="Sem atividade" selected={!selection} onPress={() => choose(undefined)} />
    {items.map(a => <Choice key={a.id} label={a.type + ' · ' + new Date(a.ended).toLocaleDateString('pt-BR')}
      selected={selection?.id === a.id} onPress={() => choose({ id: a.id, type: a.type })} />)}
    {!items.length && <Body>Nenhuma atividade disponível neste aparelho.</Body>}
  </View>;
}

function Attachment({ photo, choose, disabled, preparing }: { preparing: (v: boolean) => void; photo: string; choose: (v: string) => void; disabled: boolean }) {
  const picker = useRef<HTMLInputElement>(null), alive = useRef(true);
  const [loading, setLoading] = useState(false), [error, setError] = useState('');
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function prepare(file?: File) {
    if (!file) return;
    preparing(true); setLoading(true); setError('');
    try {
      const value = await prepareGroupImage(file, 240);
      if (alive.current) choose(value);
    } catch {
      if (alive.current) setError('Não foi possível preparar a foto.');
    } finally {
      if (alive.current) { setLoading(false); preparing(false); }
    }
  }
  return <>
    <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Selecionar arquivo de foto" style={{ display: 'none' }}
      onChange={e => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void prepare(f); }} />
    {!!photo && <Pixels data={photo} size={240} />}
    {!!photo && <Button quiet label="Remover anexo" disabled={disabled || loading} onPress={() => choose('')} />}
    <Button quiet label={loading ? 'Preparando foto…' : 'Anexar foto'} disabled={disabled || loading} onPress={() => picker.current?.click()} />
    {!!error && <Body>{error}</Body>}
  </>;
}

function Entry({ item, kind, owner, group, canModerate, busy, confirm, report, react, comments, reply, refresh }: {
  item: Item; kind: Kind; owner: string; group: string; canModerate: boolean; busy: boolean; refresh: number;
  confirm: () => void; report: () => void; react?: () => void; comments?: () => void; reply?: () => void;
}) {
  const [image, setImage] = useState<{data:string;refresh:number}>();
  const [loading, wait] = useState(false), [error, fail] = useState('');
  const generation = useRef(0), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const showImage = image && image.refresh === refresh ? image.data : '';
  async function photo() {
    const id = ++generation.current;
    wait(true); fail('');
    try {
      const result = await community<{rgb:string}>(owner, kind === 'post' ? 'content_post_photo' : 'content_photo', { group, id: item.id });
      if (mounted.current && id === generation.current && accountScope() === owner) { setImage({ data: result.rgb, refresh }); }
    } catch { if (mounted.current && id === generation.current) fail('Foto indisponível.'); }
    finally { if (mounted.current && id === generation.current) wait(false); }
  }
  return <Card>
    <View style={row}><Avatar data={item.avatar} /><View style={{ flex: 1 }}>
      <Body strong>@{item.username}{item.mine ? ' · Você' : ''}</Body>
      <Body>{new Date(item.at).toLocaleString('pt-BR')}</Body>
    </View></View>
    {!!item.reply && <Body>Em resposta a @{item.reply.username}: {item.reply.body || "Foto"}</Body>}
    {!!item.activity && <Body strong>{item.activity}</Body>}
    {!!item.body && <Body>{item.body}</Body>}
    {item.photo && (showImage ? <Pixels data={showImage} size={240} /> : <Button quiet disabled={loading || busy} label={loading ? 'Carregando foto…' : 'Ver foto'} onPress={() => void photo()} />)}
    {!!error && <Body>{error}</Body>}
    {kind === 'post' && <>
      <Button quiet label={(item.reacted ? 'Remover reação' : 'Apoiar publicação') + (item.reactionCount ? ' · ' + item.reactionCount : '')} disabled={busy} onPress={() => react?.()} />
      <Button quiet label="Ver comentários" disabled={busy} onPress={() => comments?.()} />
    </>}
    {kind === 'message' && <Button quiet label="Responder" disabled={busy} onPress={() => reply?.()} />}
    {(item.mine || canModerate) && <Button quiet label={'Remover ' + (kind === 'message' ? 'mensagem' : kind === 'post' ? 'publicação' : 'comentário')} disabled={busy} onPress={confirm} />}
    {!item.mine && <Button quiet label="Denunciar conteúdo" disabled={busy} onPress={report} />}
  </Card>;
}

type StreamProps = {
  owner: string; group: string; refresh: number; canModerate: boolean; initialTab?: 'chat' | 'feed';
};

export function GroupStream(props: StreamProps) {
  return <Stream key={JSON.stringify([props.owner, props.group, props.initialTab])} {...props} />;
}

function Stream({ owner, group, refresh, canModerate, initialTab }: StreamProps) {
  const c = useColors();
  const [tab, setTab] = useState(initialTab === 'feed' ? 'Feed' : 'Chat'), [thread, setThread] = useState<number>();
  const [items, setItems] = useState<Item[]>(), [more, setMore] = useState(false);
  const [preview, setPreview] = useState(false), [preparing, setPreparing] = useState(false);
  const [busy, wait] = useState(false), [error, fail] = useState(''), [notice, announce] = useState('');
  const [reason, setReason] = useState<Reason>(), [target, setTarget] = useState<{ id: number; type: Kind; report: boolean }>();
  const epoch = useRef(0), locked = useRef(false), mounted = useRef(false);
  const kind: Kind = tab === 'Chat' ? 'message' : thread === undefined ? 'post' : 'comment';
  const { text, photo, selection, edit, prepare } = useSocialDraft(owner, group, kind, thread);
  const invalidate = useCallback(() => { epoch.current++; }, []);
  const valid = useCallback((ticket: number) => mounted.current && epoch.current === ticket && accountScope() === owner, [owner]);

  const load = useCallback(async (before?: number) => {
    if (locked.current || accountScope() !== owner || !mounted.current) return;
    const ticket = ++epoch.current;
    wait(true); fail('');
    try {
      const response = await community<Item[]>(owner, 'content_' + (kind === 'message' ? 'chat' : kind === 'post' ? 'feed' : 'comments'), {
        group, before, ...(thread === undefined ? {} : { id: thread }),
      });
      if (!valid(ticket)) return;
      setItems(previous => before ? [...(previous ?? []), ...response.filter(item => !previous?.some(p => p.id === item.id))] : response);
      setMore(response.length === 30);
      if (kind === 'message' && !before && response[0]) {
        await community(owner, 'content_read', { group, id: response[0].id }).catch(() => {});
      }
    } catch {
      if (valid(ticket)) { setItems(undefined); fail(failure); }
    } finally { if (valid(ticket)) wait(false); }
  }, [owner, group, kind, thread, valid]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; invalidate(); };
  }, [invalidate]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load, refresh]);

  async function write(action: string, payload: Record<string, unknown>, message: string, after?: () => void) {
    if (busy || locked.current || !mounted.current || accountScope() !== owner) return;
    locked.current = true;
    const ticket = ++epoch.current;
    wait(true); fail(''); announce('');
    let success = false;
    try {
      await community(owner, 'content_' + action, { group, ...payload });
      after?.();
      if (!valid(ticket)) return;
      success = true;
      announce(message);
    } catch { if (valid(ticket)) fail(failure); }
    finally {
      locked.current = false;
      if (valid(ticket)) wait(false);
    }
    if (success && valid(ticket)) void load();
  }
  function draft() {
    setPreview(false);
  }
  function reset() {
    draft(); setTarget(undefined); setReason(undefined);
  }
  function change(next: string, selected?: number) {
    if (busy || locked.current || preparing) return;
    invalidate(); setItems(undefined); setMore(false);
    setTab(next); setThread(selected); reset(); announce(''); fail('');
  }
  function send() {
    const attempt = prepare();
    if (!attempt) return;
    const payload = { body: text.trim(), nonce: attempt.nonce, ...(photo ? { photo } : {}),
      ...(kind === 'post' && selection ? { activity: selection.type } : {}),
      ...(kind === 'message' && selection ? { replyTo: Number(selection.id) } : {}),
      ...(kind === 'comment' ? { id: thread } : {}) };
    void write(kind === 'message' ? 'send' : kind === 'post' ? 'post' : 'comment', payload,
      kind === 'message' ? 'Mensagem enviada.' : kind === 'post' ? 'Publicação compartilhada.' : 'Comentário enviado.', () => { attempt.confirm(); reset(); });
  }
  return <>
    <Body strong>Conversas e publicações</Body>
    <Choices values={['Chat', 'Feed']} value={tab} pick={next => { if (next !== tab || thread !== undefined) change(next); }} />
    {thread !== undefined && <Button quiet label="‹ Voltar ao feed" disabled={busy} onPress={() => change('Feed')} />}
    {!!error && <Text accessibilityRole="alert" style={{ color: c.error }}>{error}</Text>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={{ color: c.accent }}>{notice}</Text>}
    {target && <Card>
      <Body strong>{target.report ? 'Denunciar conteúdo' : 'Remover conteúdo?'}</Body>
      <Body>{target.report ? 'Escolha o motivo. Apenas a equipe autorizada poderá analisar sua denúncia.' : 'O conteúdo será removido da visualização do grupo.'}</Body>
      {target.report && <Actions>{Object.entries(labels).map(([key, value]) =>
        <Choice key={key} label={value} selected={reason === key} onPress={() => setReason(key as Reason)} />)}</Actions>}
      <Button label="Confirmar" disabled={busy || (target.report && !reason)} onPress={() =>
        void write(target.report ? 'report' : 'delete', { id: target.id, type: target.type, ...(target.report ? { reason } : {}) },
          target.report ? 'Denúncia registrada.' : 'Conteúdo removido.', () => { setTarget(undefined); setReason(undefined); })} />
      <Button label="Cancelar" quiet disabled={busy} onPress={() => { setTarget(undefined); setReason(undefined); }} />
    </Card>}
    <Card>
      <Body strong>{kind === 'message' ? 'Nova mensagem' : kind === 'post' ? 'Publicar no grupo' : 'Novo comentário'}</Body>
      {kind === 'message' && selection && <>
        <Body>Respondendo a: {items?.find(item => String(item.id) === selection.id)?.body || 'mensagem anterior'}</Body>
        <Button quiet label="Cancelar resposta" disabled={busy} onPress={() => { edit({ selection: undefined }); draft(); }} />
      </>}
      <Field label="Texto" value={text} onChangeText={v => { edit({ text: v }); draft(); }}
        editable={!busy} multiline maxLength={kind === 'message' ? 500 : kind === 'post' ? 1000 : 500} />
      {kind !== 'comment' && <Attachment preparing={setPreparing} key={kind} disabled={busy || preview} photo={photo} choose={v => {edit({ photo: v }); draft();}} />}
      {kind === 'post' && <RecordedActivity owner={owner} selection={selection} choose={value => { edit({ selection: value }); draft(); }} />}
      {preview && <View style={{ gap: 8 }}>
        <Body strong>Prévia · público: membros deste grupo privado</Body>
        {!!selection && <Body>{kind === 'message' ? 'Inclui referência à mensagem original.' : selection.type}</Body>}
        {!!text.trim() && <Body>{text.trim()}</Body>}
        {!!photo && <Body>Inclui a foto selecionada.</Body>}
        <Body>Os membros podem guardar uma cópia. Confira se deseja compartilhar estas informações.</Body>
        <Button label={kind === 'post' ? 'Publicar agora' : 'Enviar agora'} disabled={busy} onPress={send} />
        <Button quiet label="Voltar à edição" disabled={busy} onPress={() => setPreview(false)} />
      </View>}
      {!preview && <Button label="Revisar antes de enviar" disabled={busy || preparing || (!text.trim() && !photo && (kind !== 'post' || !selection))} onPress={() => setPreview(true)} />}
    </Card>
    {busy && <Body>Consultando o servidor…</Body>}
    {!busy && items?.length === 0 && <Body>{kind === 'message' ? 'Nenhuma mensagem.' : kind === 'post' ? 'Nenhuma publicação.' : 'Nenhum comentário.'}</Body>}
    {items?.map(item => <Entry key={kind + item.id} owner={owner} group={group} item={item} kind={kind} refresh={refresh} busy={busy} canModerate={canModerate}
      confirm={() => setTarget({ id: item.id, type: kind, report: false })}
      report={() => { setTarget({ id: item.id, type: kind, report: true });setReason(undefined); }}
      react={() => void write('react', { id: item.id, active: !item.reacted }, item.reacted ? 'Reação removida.' : 'Reação enviada.')}
      reply={() => { edit({ selection: { id: String(item.id), type: 'reply' } }); draft(); }}
      comments={() => change('Feed', item.id)} />)}
    <Button label="Atualizar conteúdo" quiet disabled={busy} onPress={() => void load()} />
    {more && <Button label="Carregar anteriores" disabled={busy} onPress={() => void load(items?.at(-1)?.id)} />}
  </>;
}
