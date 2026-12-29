import { renameProfile, useSession } from './session';
import { useState } from 'react';
import { Alert } from 'react-native';
import { remote } from '../data/remote';
import { revokeOtherSessions } from '../data/deviceSessions';
import { Card, Button, Body, Field } from '../ui/kit';

export function AccountTools({ owner, disabled }: { owner: string; disabled: boolean }) {
  const {account, methods} = useSession();
  const profile = account?.profile;
  const [name, setName] = useState(profile?.display_name ?? '');
  const [editing, edit] = useState(false),
    [current, old] = useState(''),
    [next, set] = useState(''),
    [busy, wait] = useState(false);
  function close() {
    old('');
    set('');
    edit(false);
  }
  async function change() {
    wait(true);
    try {
      const auth = remote().auth;
      if ((await auth.getUser()).data.user?.id !== owner) throw Error();
      const { error } = await auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
      Alert.alert('Senha alterada.');
    } catch {
      Alert.alert('Confira sua senha atual e a conexão. Entre novamente se necessário.');
    } finally {
      close();
      wait(false);
    }
  }
  async function revoke() {
    wait(true);
    try {
      await revokeOtherSessions(remote().auth, owner);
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
        onPress={() => renameProfile(owner, name)}
      />
      <Body strong>Segurança da conta</Body>
      {methods && <Body>{methods.google ? 'Google vinculado.' : 'Para usar o Google, entre com o mesmo e-mail confirmado. O Supabase verifica o vínculo. Não use outro endereço.'}</Body>}
      {methods?.google && !methods.email && <Body>Para definir uma senha, saia e use Esqueci minha senha com o e-mail do Google. Abra o link no navegador em que fez o pedido.</Body>}
      {editing ? (
        <>
          <Field
            label="Senha atual"
            secureTextEntry
            autoComplete="current-password"
            value={current}
            onChangeText={old}
          />
          <Field
            label="Nova senha (8 ou mais caracteres)"
            secureTextEntry
            autoComplete="new-password"
            value={next}
            onChangeText={set}
          />
          <Button
            label="Salvar senha"
            disabled={busy || disabled || !current || next.length < 8 || next === current}
            onPress={() => void change()}
          />
          <Button quiet label="Cancelar" disabled={busy} onPress={close} />
        </>
      ) : (
        <Button quiet disabled={disabled} label="Alterar senha" onPress={() => edit(true)} />
      )}
      <Body strong>Sessões em outros aparelhos</Body>
      <Body>Encerre as outras sessões da sua conta se não reconhecer algum acesso. A lista individual de dispositivos ainda não está disponível. Isso não apaga treinos nem cópias offline em outros aparelhos.</Body>
      <Button
        quiet
        label="Encerrar outras sessões"
        disabled={busy || editing || disabled}
        onPress={() => Alert.alert(
          'Encerrar outras sessões?',
          'Você manterá esta sessão. Outros aparelhos precisarão entrar novamente após a expiração dos tokens; registros locais não serão apagados.',
          [{ text: 'Cancelar' }, { text: 'Encerrar outras sessões', onPress: () => void revoke() }],
        )}
      />
    </Card>
  );
}
