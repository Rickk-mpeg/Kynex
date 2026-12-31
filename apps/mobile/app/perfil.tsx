import { PermissionSettings } from '../src/features/Permissions';
import { AccountAvatar } from '../src/features/AccountAvatar';
import { Legal } from '../src/features/Legal';
import { AccountTools } from '../src/features/AccountTools';
import { socialKey } from '../src/social/identity';
import { BodyPicker } from '../src/journey/BodyPicker';
import { DataTools } from '../src/features/DataTools';
import { configured } from '../src/data/remote';
import { demo } from '../src/features/demo';
import { Platform, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, Card, Screen, ThemePicker, Title } from '../src/ui/kit';
import { wallet } from '../src/journey/wallet';
import { useJourney } from '../src/journey/useJourney';
import { trainingDatabase, logout, useSession } from '../src/features/session';

export default function Profile() {
  const router = useRouter();
  const { account, busy, online } = useSession();
  const journey = useJourney(account?.id);
  const message = [
    Platform.OS === 'web' && demo
      ? 'Apaga definitivamente deste navegador o perfil, planos, Agenda, fotos, treinos em andamento, rotas, histórico, diário, XP e itens. A conta KYNEX fica preservada.'
      : demo
        ? 'O perfil, as fichas e todo o histórico de demonstração serão apagados.'
        : 'Os dados offline ficam neste aparelho, vinculados à sua conta.',

    !online && 'Sem conexão, a saída vale apenas neste aparelho.',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Screen>
      <Title>Meu perfil</Title>
      <Card>
        {!demo && account && <AccountAvatar key={account.id} owner={account.id} />}
        <Body strong>{account?.profile?.display_name}</Body>
        {journey?.gamification && account && wallet(trainingDatabase(), account.id).inventory('title') > 0 && (
          <Body>No meu ritmo</Body>
        )}
        <Body>Português (Brasil) · {account?.profile?.timezone}</Body>
      </Card>
      <Button label="Configurações e ajuda" onPress={() => router.push('/configuracoes')} />
      <Button quiet label="Preferências da ofensiva" onPress={() => router.push('/ofensiva')} />
      <Button label="Diário de recuperação" onPress={() => router.push('/recuperacao')} />
      {journey?.gamification !== false && <Button label="Loja de recompensas" onPress={() => router.push('/loja')} />}
      {account && (configured || Platform.OS === 'web') && (
        <DataTools key={account.id} owner={account.id} online={online && !busy} />
      )}
      {!demo && configured && account && (
        <AccountTools key={account.id} owner={account.id} disabled={busy || !online} />
      )}
      {!demo && configured && account && (
        <Card>
          <Body strong>Privacidade da conta</Body>
          <Body>Revise a descoberta do seu usuário, contatos e avisos. As escolhas de sincronização, fotos e rotas ficam nesta mesma tela, em Sincronização privada.</Body>
          <Button quiet label="Visibilidade e contatos" onPress={() => router.navigate({ pathname: '/social', params: { aba: 'Meu perfil' } })} />
        </Card>
      )}
      <ThemePicker />
      <PermissionSettings />
      <Legal />
      {Platform.OS === 'web' && demo && configured && (
        <Button
          label="Entrar na conta KYNEX"
          quiet
          onPress={() => {
            // Keep legacy access until explicit proof of ownership in Social.
            Alert.alert(
              'Entrar na conta KYNEX?',
              'O perfil local, seus treinos e suas fotos continuarão neste navegador. Nenhum dado local será importado automaticamente. Guarde antes a chave do Social antigo para vinculá-lo.',
              [
                { text: 'Cancelar' },
                {
                  text: 'Continuar',
                  onPress: () => {
                    localStorage.setItem('kynex.email', 'enabled');
                    location.assign('/conta/');
                  },
                },
              ],
            );
          }}
        />
      )}
      <Button quiet label="Perfil de treino" onPress={() => router.push('/personal')} />
      <BodyPicker />
      <Body>
        {Platform.OS === 'web' && demo
          ? 'Seus treinos ficam neste navegador. Saia do Social antes de apagar dados locais. Guarde sua chave privada.'
          : demo
            ? 'Seus treinos ficam neste aparelho. Reiniciar apaga todos os dados da demonstração.'
            : 'Seu histórico é privado. A sincronização exige ativação neste aparelho.'}
      </Body>
      <Button
        label="Voltar"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <Button
        quiet
        label={
          Platform.OS === 'web' && demo
            ? 'Apagar dados locais'
            : demo
              ? 'Reiniciar demonstração'
              : 'Sair da conta'
        }
        disabled={busy}
        onPress={() =>
          Platform.OS === 'web' && demo && localStorage.getItem(socialKey())
            ? Alert.alert('Abra o Social', 'Guarde sua chave e saia do Social antes de continuar.')
            : Alert.alert(
                Platform.OS === 'web' && demo
                  ? 'Apagar dados locais?'
                  : demo
                    ? 'Reiniciar demonstração?'
                    : 'Sair da conta?',
                message,
                [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text:
                      Platform.OS === 'web' && demo
                        ? 'Apagar definitivamente'
                        : demo
                          ? 'Reiniciar'
                          : 'Sair',
                    style: 'destructive',
                    onPress: logout,
                  },
                ],
              )
        }
      />
    </Screen>
  );
}
