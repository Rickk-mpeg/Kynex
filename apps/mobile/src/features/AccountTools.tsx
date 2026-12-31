import { renameProfile, useSession } from './session';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';
import { requestEmailChange, validAddress } from '../data/emailChange';
import { callback } from '../data/protocol';
import { isolatedAuth, remote } from '../data/remote';
import { revokeOtherSessions } from '../data/deviceSessions';
import { Card, Button, Body, Field } from '../ui/kit';

export function AccountTools({ owner, disabled }: { owner: string; disabled: boolean }) {
  const {account, methods, emailPending} = useSession();
  const profile = account?.profile;
  const [draft, setName] = useState<string | null>(null);
  const [sessions, setSessions] = useState<{total:number; sessions:{created:string; current:boolean}[]} | null>(null);
  const name = draft ?? profile?.display_name ?? '';
  const [editing, edit] = useState<'email' | 'password' | null>(null),
    [current, old] = useState(''),
    [next, set] = useState(''),
    [busy, wait] = useState(false);
  function close() {
    old('');
    set('');
    edit(null);
  }
  async function change() {
    wait(true);
    try {
      if (editing === 'email') {
        await requestEmailChange(remote().auth, isolatedAuth, owner, current, next,
          Platform.OS === 'web' ? location.origin + '/conta/' : callback);
        Alert.alert('Confirme a troca de e-mail', 'Confira o endereço atual e o novo. Abra os links enviados pelo KYNEX. A solicitação por si só não confirma a troca.');
        return;
      }
      const auth = remote().auth;
      if ((await auth.getUser()).data.user?.id !== owner) throw Error();
      const { error } = await auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
      Alert.alert('Senha alterada.');
    } catch {
      Alert.alert(editing === 'email'
        ? 'Não foi possível confirmar o pedido. Confira os dois e-mails, a senha e a conexão antes de tentar novamente.'
        : 'Confira sua senha atual e a conexão. Entre novamente se necessário.');
    } finally {
      close();
      wait(false);
    }
  }
  async function inspectSessions() {
    wait(true);
    setSessions(null);
    try {
      const {data,error}=await remote().rpc('session_summary',{expected:owner});
      if(error)throw error;
      setSessions(data);
    }catch{Alert.alert('Sessões indisponíveis','Confira a conexão e tente novamente.');}
    finally{wait(false);}
  }
  async function revoke() {
    wait(true);
    try {
      await revokeOtherSessions(remote().auth, owner);
      setSessions(null);
      Alert.alert('Solicitação concluída', 'As outras sessões não poderão renovar o acesso. Tokens já emitidos podem continuar válidos até expirar. Este aparelho continua conectado.');
    } catch {
      Alert.alert('Não foi possível confirmar o encerramento das sessões', 'Confira a conexão e sua conta. Nenhuma exclusão de registros foi solicitada.');
    } finally {
      wait(false);
    }
  }
  return (
    <Card>
      <Body strong>Conta KYNEX</Body>
      <Field label="Nome de exibição" value={name} onChangeText={setName} maxLength={60} />
      <Button
        label="Salvar nome"
        disabled={busy || disabled || !name.trim() || name.trim() === profile?.display_name}
        onPress={async () => { if (await renameProfile(owner, name)) setName(null); }}
      />
      <Body strong>Segurança da conta</Body>
      {methods && <Body>{methods.google ? 'Google vinculado.' : 'Para usar o Google, entre com o mesmo e-mail confirmado. O Supabase verifica o vínculo. Não use outro endereço.'}</Body>}
      {methods?.google && !methods.email && <Body>Para definir uma senha, saia e use Esqueci minha senha com o e-mail do Google. Abra o link no navegador em que fez o pedido.</Body>}
      {emailPending && <Body>Troca de e-mail pendente. Confira as duas caixas de entrada.</Body>}
      {editing ? (
        <>
          <Field
            label="Senha atual"
            secureTextEntry
            autoComplete="current-password"
            value={current}
            onChangeText={old}
          />
          {editing === 'email' ? (
            <>
              <Field label="Novo e-mail" value={next} onChangeText={set} keyboardType="email-address"
                autoComplete="email" maxLength={254} />
              <Body>Você precisará confirmar a alteração por e-mail. A conta Google vinculada permanece a mesma.</Body>
              <Button label="Solicitar alteração" disabled={busy || disabled || !current || !validAddress(next.trim())}
                onPress={() => void change()} />
            </>
          ) : (
            <>
              <Field label="Nova senha (8 ou mais caracteres)" secureTextEntry autoComplete="new-password"
                value={next} onChangeText={set} />
              <Button label="Salvar senha"
                disabled={busy || disabled || !current || next.length < 8 || next === current}
                onPress={() => void change()} />
            </>
          )}
          <Button quiet label="Cancelar" disabled={busy} onPress={close} />
        </>
      ) : (
        <>
          <Button quiet disabled={busy || disabled} label="Alterar senha" onPress={() => edit('password')} />
          {methods?.email && <Button quiet disabled={busy || disabled}
            label="Alterar e-mail" onPress={() => edit('email')} />}
        </>
      )}
      <Body strong>Sessões em outros aparelhos</Body>
      <Body>Encerre as outras sessões da sua conta se não reconhecer algum acesso. Cada entrada representa uma sessão registrada, que pode não equivaler a um aparelho físico. Isso não apaga treinos nem cópias offline em outros aparelhos.</Body>
      <Button quiet disabled={busy || !!editing || disabled} label="Consultar sessões" onPress={() => void inspectSessions()} />
      {!disabled && sessions && <>
        <Body>{sessions.total} sessões registradas · até 50 exibidas</Body>
        {sessions.sessions.map((item,i) => <Body key={i}>{item.current?'Esta sessão':'Outra sessão'} · {new Date(item.created).toLocaleString('pt-BR')}</Body>)}
      </>}
      <Button
        quiet
        label="Encerrar outras sessões"
        disabled={busy || !!editing || disabled}
        onPress={() => Alert.alert(
          'Encerrar outras sessões?',
          'Você manterá esta sessão. Outros aparelhos precisarão entrar novamente após a expiração dos tokens; registros locais não serão apagados.',
          [{ text: 'Cancelar' }, { text: 'Encerrar outras sessões', onPress: () => void revoke() }],
        )}
      />
    </Card>
  );
}
