import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useSession } from '../features/session';
import { Body, Button, Card, Field, row, useColors } from '../ui/kit';
import { Actions, Choice } from '../strength/parts';
import { community } from './communityApi';
import { accountScope } from './identity';
import { Avatar } from './Community.web';
import { prepareGroupImage } from './groupMedia';
import { GroupStream } from './GroupStream.web';
import { GroupEvents } from './GroupEvents.web';

type Role = 'owner' | 'admin' | 'member';
type Group = {
  id: string; name: string; role: Role; unread: number; muted: boolean; chatMuted?: boolean; description: string;
  avatar?: string | null; restricted?: boolean;
};
type Invite = { id: string; name: string; expires: string; username: string };
type Member = { id: string; username: string; role: Role; me: boolean };
type List = { groups: Group[]; invites: Invite[] };
type Detail = Group & { members: Member[]; sent: Invite[]; limit: number };
type Confirm = { title: string; description: string; run: () => void };
const roles: Record<Role, string> = { owner: 'Proprietário', admin: 'Administrador', member: 'Membro' };
const reasons = {
  harassment: 'Assédio ou intimidação',
  inappropriate: 'Conteúdo inadequado',
  spam: 'Spam',
  privacy: 'Violação de privacidade',
  other: 'Outro motivo',
};
type Reason = keyof typeof reasons;


function GroupForm({ group, busy, submit, cancel }: {
  group?: Detail; busy: boolean;
  submit: (name: string, description: string, avatar: string | undefined, nonce: string) => void;
  cancel: () => void;
}) {
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [avatar, setAvatar] = useState<string>();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const nonce = useRef<string | undefined>(undefined);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => { generation.current++; }, []);
  const valid = name.trim().length >= 3 && name.trim().length <= 60 && description.trim().length <= 300;
  async function selected(img?: File) {
    if (!img) return;
    const id = ++generation.current;
    setProcessing(true);
    setError('');
    try {
      const rgb = await prepareGroupImage(img, 48);
      if (id === generation.current) { setAvatar(rgb); nonce.current = undefined; }
    } catch {
      if (id === generation.current) setError('Não foi possível preparar a imagem. Escolha JPEG, PNG ou WebP de até 8 MB.');
    } finally {
      if (id === generation.current) setProcessing(false);
    }
  }
  const blocked = busy || processing;
  return <Card>
    <Body strong>{group ? 'Editar grupo' : 'Criar grupo privado'}</Body>
    <Body>Apenas membros convidados e que aceitem participar terão acesso ao grupo.</Body>
    <Field label="Nome do grupo" value={name} onChangeText={v => {setName(v);nonce.current = undefined;}} maxLength={60} editable={!blocked} />
    <Field label="Descrição (opcional)" value={description} onChangeText={v => {setDescription(v);nonce.current = undefined;}} multiline maxLength={300} editable={!blocked} />
    <Avatar data={avatar === undefined ? group?.avatar ?? undefined : avatar || undefined} />
    <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Arquivo da imagem do grupo" style={{ display: 'none' }}
      onChange={event => { const picked = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void selected(picked); }} />
    <Button label={processing ? 'Preparando foto…' : 'Escolher foto opcional'} quiet disabled={blocked} onPress={() => file.current?.click()} />
    {!!(avatar || (avatar === undefined && group?.avatar)) && <Button label="Remover foto" quiet disabled={blocked} onPress={() => {setAvatar('');nonce.current = undefined;}} />}
    {!!error && <Body>{error}</Body>}
    <Body>A foto será visível aos membros. Escolha uma imagem que você tenha permissão de compartilhar.</Body>
    <Button label={group ? 'Salvar alterações' : 'Criar grupo'} disabled={blocked || !valid} onPress={() => {
      // Reutilizar o identificador quando a resposta do servidor se perder.
      nonce.current ??= crypto.randomUUID();
      submit(name.trim(), description.trim(), avatar, nonce.current);
    }} />
    <Button label="Cancelar" quiet disabled={blocked} onPress={cancel} />
  </Card>;
}

type GroupProps = {
  owner: string; refresh: number; initialGroup?: string; initialTab?: 'chat'|'feed'; event?: string;
  navigate?: (id?: string) => void;
};
function PrivateGroups({ owner, refresh, initialGroup, initialTab, event, navigate }: GroupProps) {
  const c = useColors();
  const [list, setList] = useState<List>();
  const [selected, setSelected] = useState<string | undefined>(initialGroup);
  const [detail, setDetail] = useState<Detail>();
  const [form, setForm] = useState<'create' | 'edit'>();
  const [username, setUsername] = useState('');
  const [report, setReport] = useState<string>();
  const [reason, setReason] = useState<Reason>();
  const [confirm, setConfirm] = useState<Confirm>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const active = useRef(false);
  const writing = useRef(false);
  const serial = useRef(0);
  const visible = useRef<string | undefined>(initialGroup);
  const handledRefresh = useRef(refresh);
  const valid = useCallback((ticket: number) =>
    active.current && accountScope() === owner && serial.current === ticket, [owner]);

  const reload = useCallback(async (group = visible.current) => {
    if (writing.current || !active.current || owner !== accountScope()) return;
    const id = ++serial.current;
    setBusy(true);
    setError('');
    try {
      const result = await community<List>(owner, 'group_list');
      if (!valid(id)) return;
      setList(result);
      if (group && result.groups.some(g => g.id === group && !g.restricted)) {
        const item = await community<Detail>(owner, 'group_detail', { group });
        if (valid(id)) setDetail(item);
      } else if (group) {
        visible.current = undefined;
        setSelected(undefined);
        setDetail(undefined);
        setForm(undefined);
        setConfirm(undefined);
        setReport(undefined);
        setNotice('O grupo está indisponível para esta conta.');
      }
    } catch {
      if (valid(id)) {
        setConfirm(undefined);
        setReport(undefined);
        setList(undefined);
        setDetail(undefined);
        setError('Não foi possível consultar os grupos. Atualize antes de tentar novamente.');
      }
    } finally {
      if (valid(id)) setBusy(false);
    }
  }, [owner, valid]);

  useEffect(() => {
    active.current = true;
    const timer = setTimeout(() => void reload(), 0);
    return () => { active.current = false; clearTimeout(timer); writing.current = false; };
  }, [reload]);
  useEffect(() => {
    if (handledRefresh.current !== refresh) { handledRefresh.current = refresh; const timer = setTimeout(() => void reload(), 0); return () => clearTimeout(timer); }
  }, [refresh, reload]);

  const run = async (action: string, data: Record<string, unknown>, success: string, after?: (result: { id?: string }) => void) => {
    if (!active.current || owner !== accountScope() || busy || writing.current) return;
    const id = ++serial.current;
    writing.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    setConfirm(undefined);
    try {
      const result = await community<{ id?: string }>(owner, action, data);
      if (!valid(id)) return;
      setNotice(success);
      after?.(result);
    } catch {
      if (valid(id)) setError('O servidor não confirmou a ação. Atualize para conferir antes de tentar novamente.');
      return;
    } finally {
      if (valid(id)) { writing.current = false; setBusy(false); }
    }
    if (valid(id)) await reload();
  };
  function open(group: Group) {
    if (busy || group.restricted) return;
    if (navigate) return navigate(group.id);
    setNotice('');
    setReport(undefined);
    setReason(undefined);
    setConfirm(undefined);
    setUsername('');
    visible.current = group.id;
    setSelected(group.id);
    setDetail(undefined);
    void reload(group.id);
  }
  function close() {
    if (initialGroup) navigate?.();
    visible.current = undefined;
    setSelected(undefined);
    setDetail(undefined);
    setForm(undefined);
    setReport(undefined);
    setConfirm(undefined);
    setNotice('');
    setError('');
  }
  function ask(title: string, description: string, action: string, payload: Record<string, unknown>, success: string, after?: () => void) {
    setConfirm({ title, description, run: () => void run(action, payload, success, after) });
  }
  function dismissGroup() {
    if (initialGroup) navigate?.();
    visible.current = undefined;
    setSelected(undefined);
    setDetail(undefined);
    setForm(undefined);
  }
  const groupAction = (action: string, group: string, success: string, fields = {}) => void run(action, { group, ...fields }, success);
  const group = detail && detail.id === selected ? detail : undefined;
  const canAdmin = group?.role === 'owner' || group?.role === 'admin';
  const nameValid = /^[a-z][a-z0-9_]{2,23}$/i.test(username.trim());

  return <>
    {!!error && <Text accessibilityRole="alert" style={{ color: c.error }}>{error}</Text>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={{ color: c.accent }}>{notice}</Text>}
    {busy && <Body>Atualizando grupos…</Body>}
    {confirm && <Card>
      <Body strong>{confirm.title}</Body><Body>{confirm.description}</Body>
      <Button label="Confirmar" onPress={confirm.run} disabled={busy} />
      <Button label="Cancelar confirmação" quiet onPress={() => setConfirm(undefined)} disabled={busy} />
    </Card>}
    {!list && !busy && <Button label="Tentar novamente" onPress={() => void reload()} />}
    {list && !selected && <>
      <Body>Seus grupos privados ({list.groups.length})</Body>
      {form !== 'create' ? <Button label="Novo grupo" disabled={busy || !!confirm} onPress={() => setForm('create')} /> :
        <GroupForm busy={busy} cancel={() => setForm(undefined)} submit={(name, description, avatar, nonce) =>
          void run('group_create', { name, description, avatar, nonce }, 'Grupo criado.', result => {
            setForm(undefined);
            if (navigate && result.id) return navigate(result.id);
            visible.current = result.id;
            setSelected(result.id);
          })} />}
      {!list.groups.length && <Body>Nenhum grupo. Crie um grupo ou aceite um convite de um amigo.</Body>}
      {list.groups.map(g => <Card key={g.id}>
        <View style={row}><Avatar data={g.restricted ? undefined : g.avatar} /><View style={{ flex: 1 }}>
          <Body strong>{g.name}</Body><Body>{roles[g.role]}{g.muted && g.chatMuted ? ' · Silenciado' : g.muted ? ' · Atividades silenciadas' : g.chatMuted ? ' · Chat silenciado' : ''}{!g.restricted && g.unread > 0 ? ' · ' + g.unread + ' não lidas' : ''}</Body>
        </View></View>
        {!g.restricted && <>
          {!!g.description && <Body>{g.description}</Body>}
          <Button label={'Abrir grupo · ' + g.name} disabled={busy || !!confirm} onPress={() => open(g)} />
        </>}
        {g.restricted && <>
          <Body>O acesso aos conteúdos está restrito por privacidade. Você pode deixar o grupo ou usar as opções disponíveis.</Body>
          <Button label="Denunciar grupo" quiet disabled={busy || !!confirm} onPress={() => { setReport(g.id); setReason(undefined); }} />
          {g.role === 'owner' ?
            <Button label="Excluir grupo" quiet disabled={busy || !!confirm} onPress={() => ask('Excluir grupo?', 'A exclusão encerra o grupo para todos os membros.', 'group_delete', { group: g.id }, 'Grupo excluído.')} /> :
            <Button label="Sair do grupo" quiet disabled={busy || !!confirm} onPress={() => ask('Sair do grupo?', 'Você perderá acesso ao conteúdo privado.', 'group_leave', { group: g.id }, 'Você saiu do grupo.')} />}
        </>}
      </Card>)}
      <Body strong>Convites recebidos</Body>
      {!list.invites.length && <Body>Nenhum convite pendente.</Body>}
      {list.invites.map(inv => <Card key={inv.id}>
        <Body strong>{inv.name}</Body>
        <Body>Enviado por @{inv.username} · expira {new Date(inv.expires).toLocaleString('pt-BR')}</Body>
        <Button label={'Aceitar convite · ' + inv.name} disabled={busy || !!confirm} onPress={() =>
          ask('Participar de ' + inv.name + '?', 'Os membros poderão ver seu nome de usuário. Você pode sair quando quiser.', 'group_accept', { invite: inv.id }, 'Convite aceito.')} />
        <Button label={'Recusar convite · ' + inv.name} quiet disabled={busy || !!confirm} onPress={() =>
          void run('group_decline', { invite: inv.id }, 'Convite recusado.')} />
      </Card>)}
    </>}
    {selected && <>
      <Button label="‹ Todos os grupos" quiet disabled={busy} onPress={close} />
      {group && event && selected === initialGroup && <GroupEvents key={event} owner={owner} group={group.id} refresh={refresh} focus={event} />}
      {group && initialTab && selected === initialGroup && <GroupStream key={group.id} owner={owner} group={group.id} refresh={refresh} canModerate={!!canAdmin} initialTab={initialTab} />}
      {group && <Card>
        <View style={row}><Avatar data={group.avatar} /><View style={{ flex: 1 }}><Body strong>{group.name}</Body><Body>{roles[group.role]}</Body></View></View>
        {!!group.description && <Body>{group.description}</Body>}
        <Body>Membros · {group.members.length}/{group.limit}</Body>
        <Button label={group.chatMuted ? 'Reativar avisos do chat' : 'Silenciar chat do grupo'} quiet disabled={busy || !!confirm} onPress={() =>
          groupAction('group_mute', group.id, 'Preferência do chat salva.', { scope: 'chat', muted: !group.chatMuted })} />
        <Button label={group.muted ? 'Reativar avisos de atividade' : 'Silenciar atividades do grupo'} quiet disabled={busy || !!confirm} onPress={() =>
          groupAction('group_mute', group.id, 'Preferência de atividades salva.', { scope: 'activity', muted: !group.muted })} />
        {canAdmin && form !== 'edit' && <Button label="Editar informações" quiet disabled={busy || !!confirm} onPress={() => setForm('edit')} />}
        {canAdmin && form === 'edit' && <GroupForm key={group.id} group={group} busy={busy} cancel={() => setForm(undefined)}
          submit={(name, description, avatar) => void run('group_edit', { group: group.id, name, description, avatar }, 'Informações atualizadas.', () => setForm(undefined))} />}
        {canAdmin && <>
          <Body strong>Convidar amigo</Body>
          <Body>Apenas amizades aceitas podem receber convites. Ninguém é adicionado automaticamente.</Body>
          <Field label="Nome de usuário do amigo" value={username} onChangeText={setUsername} maxLength={24} editable={!busy && !confirm} />
          <Button label="Enviar convite" disabled={busy || !!confirm || !nameValid || group.members.length >= group.limit} onPress={() =>
            void run('group_invite', { group: group.id, username: username.trim().toLowerCase() }, 'Convite enviado.', () => setUsername(''))} />
          <Body strong>Convites enviados</Body>
          {!group.sent.length && <Body>Nenhum convite pendente.</Body>}
          {group.sent.map(inv => <View key={inv.id} style={{ gap: 4 }}>
            <Body>@{inv.username} · expira {new Date(inv.expires).toLocaleString('pt-BR')}</Body>
            <Button label={'Cancelar convite · @' + inv.username} disabled={busy || !!confirm} quiet onPress={() =>
              void run('group_cancel', { invite: inv.id }, 'Convite cancelado.')} />
          </View>)}
        </>}
        <Body strong>Integrantes</Body>
        {group.members.map(member => <View key={member.id} style={{ gap: 6 }}>
          <Body>@{member.username} · {roles[member.role]}{member.me ? ' · Você' : ''}</Body>
          {!member.me && <Button quiet disabled={busy || !!confirm} label={'Bloquear @' + member.username} onPress={() =>
            ask('Bloquear contato?', 'Vocês perderão acesso ao conteúdo dos grupos em comum enquanto participarem juntos. O bloqueio impede contato direto e convites e permanece ao recriar o Social. Se você for proprietário, transfira a propriedade antes se quiser sair.', 'group_block', { group: group.id, member: member.id }, 'Contato bloqueado.', dismissGroup)} />}
          {!member.me && ((group.role === 'owner' && member.role !== 'owner') || (group.role === 'admin' && member.role === 'member')) && <>
            <Button quiet disabled={busy || !!confirm} label={'Remover @' + member.username} onPress={() =>
              ask('Remover integrante?', 'O integrante não terá mais acesso ao conteúdo privado.', 'group_remove', { group: group.id, member: member.id }, 'Integrante removido.')} />
            {group.role === 'owner' && <>
              <Button quiet disabled={busy || !!confirm} label={(member.role === 'admin' ? 'Revogar administração de @' : 'Promover @') + member.username} onPress={() =>
                ask('Alterar função?', 'As permissões do integrante serão atualizadas.', member.role === 'admin' ? 'group_demote' : 'group_promote', { group: group.id, member: member.id }, 'Permissões atualizadas.')} />
              <Button quiet disabled={busy || !!confirm} label={'Transferir propriedade para @' + member.username} onPress={() =>
                ask('Transferir propriedade?', 'A outra pessoa passará a administrar a propriedade do grupo; você deixará de ser proprietário.', 'group_transfer', { group: group.id, member: member.id }, 'Propriedade transferida.')} />
            </>}
          </>}
        </View>)}
        <Button quiet label="Denunciar grupo" disabled={busy || !!confirm} onPress={() => { setReport(group.id); setReason(undefined); }} />
        {group.role === 'owner' ? <>
          <Body>Para sair, transfira a propriedade antes.</Body>
          <Button quiet label="Excluir grupo" disabled={busy || !!confirm} onPress={() =>
            ask('Excluir grupo?', 'A exclusão encerra o grupo para todos os membros.', 'group_delete', { group: group.id }, 'Grupo excluído.', dismissGroup)} />
        </> : <Button quiet label="Sair do grupo" disabled={busy || !!confirm} onPress={() =>
          ask('Sair do grupo?', 'Você perderá o acesso aos conteúdos privados. Cópias em outros dispositivos podem continuar existindo.', 'group_leave', { group: group.id }, 'Você saiu do grupo.', dismissGroup)} />}
      </Card>}
      {group && <>
        {(!initialTab || selected !== initialGroup) && <GroupStream key={group.id} owner={owner} group={group.id} refresh={refresh} canModerate={!!canAdmin} />}
        {(!event || selected !== initialGroup) && <GroupEvents key={group.id} owner={owner} group={group.id} refresh={refresh} />}
      </>}
    </>}
    {report && <Card>
      <Body strong>Denunciar grupo</Body><Body>O motivo será enviado para revisão autorizada. Sua denúncia não será mostrada aos demais membros.</Body>
      <Actions>{Object.entries(reasons).map(([r, label]) => <Choice key={r} label={label} selected={reason === r} disabled={busy} onPress={() => setReason(r as Reason)} />)}</Actions>
      <Button label="Enviar denúncia" disabled={busy || !reason || !!confirm} onPress={() =>
        void run('group_report', { group: report, reason }, 'Denúncia registrada.', () => { setReport(undefined); setReason(undefined); })} />
      <Button label="Cancelar denúncia" disabled={busy} quiet onPress={() => setReport(undefined)} />
    </Card>}
    {list && <Button label="Atualizar grupos" quiet disabled={busy || !!confirm} onPress={() => void reload()} />}
  </>;
}

export function Groups(props: GroupProps) {
  const { owner, initialGroup, initialTab, event } = props;
  const { account, online } = useSession();
  if (!owner || owner === 'demo-local' || owner !== account?.id) return <Body>Entre em sua conta KYNEX para acessar grupos privados.</Body>;
  if (!online) return <Body>Sem conexão. Os grupos serão consultados quando a internet voltar.</Body>;
  return <PrivateGroups key={[owner,initialGroup,initialTab,event].join(':')} {...props} />;
}
