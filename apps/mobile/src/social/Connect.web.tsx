import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { accessError, normalizeHandle, validHandle } from '../data/access';
import { accountScope } from './identity';
import { remote } from '../data/remote';
import { Body, Button, Card, Field } from '../ui/kit';

export function Connect({ refresh }: { refresh: () => void }) {
  const [handle, set] = useState(''),
    [legacy, edit] = useState(''),
    [message, say] = useState(''),
    [busy, wait] = useState(false);
  const owner = accountScope();
  useEffect(() => {
    void remote()
      .rpc('account_identity', { op: 'get' })
      .then(({ data, error }) => {
        if (error) say(accessError(error));
        if (data?.handle) set(data.handle);
      });
  }, []);
  async function link() {
    wait(true);
    try {
      const { data, error } = await remote().rpc('account_identity', {
        op: 'connect',
        candidate: handle,
        legacy: legacy.trim() || null,
      });
      if (owner !== accountScope()) return;
      if (error && error.message !== 'invalid_session') return say(accessError(error));
      if (error || data?.error || data?.handle !== handle)
        return say('Confira o usuário e a chave antiga. O vínculo exige a chave correta.');
      if (legacy.trim() === localStorage.getItem('kynex.social.session.v1'))
        localStorage.removeItem('kynex.social.session.v1');
      edit('');
      refresh();
    } catch {
      say('Falha de conexão. Tente novamente.');
    } finally {
      wait(false);
    }
  }
  return (
    <Card>
      <Body strong>Social com a sua conta KYNEX</Body>
      <Body>
        Seu usuário fica oculto na busca até você permitir. Aceite apenas pessoas conhecidas. Fotos
        e publicações exigem sua escolha. Bloqueie e denuncie contatos indesejados.
      </Body>
      <Field
        label="Usuário da sua conta"
        value={handle}
        onChangeText={(v) => set(normalizeHandle(v))}
        autoCapitalize="none"
        maxLength={24}
      />
      <Body>
        Já usava o Social? Cole sua chave antiga antes de ativar. O vínculo preserva amizades e
        conversas e desativa a chave. Sem ela, você começa com um perfil vazio.
      </Body>
      <Field label="Chave antiga, se houver" secureTextEntry value={legacy} onChangeText={edit} />
      {!!message && <Body>{message}</Body>}
      <Button
        disabled={busy || !validHandle(handle)}
        label={legacy ? 'Vincular meu Social anterior' : 'Ativar Social'}
        onPress={() =>
          Alert.alert(
            'Confirmar vínculo com @' + handle + '?',
            legacy
              ? 'Confirme que este perfil anterior é seu.'
              : 'Esta conta ficará vinculada ao novo perfil. Não será possível juntar outro depois.',
            [{ text: 'Cancelar' }, { text: 'Confirmar', onPress: () => void link() }],
          )
        }
      />
    </Card>
  );
}
