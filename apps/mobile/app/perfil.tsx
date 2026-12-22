import { demo } from '../src/features/demo';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, Card, Screen, ThemePicker, Title } from '../src/ui/kit';
import { logout, useSession } from '../src/features/session';

export default function Profile() {
  const router = useRouter();
  const { account, busy, online } = useSession();
  const message = [
    'A cópia local do perfil e o tema serão apagados.',
    account?.pending && 'As alterações ainda não enviadas serão perdidas.',
    !online && 'Sem conexão, a saída vale apenas neste aparelho.',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Screen>
      <Title>Meu perfil</Title>
      <Card>
        <Body strong>{account?.profile?.display_name}</Body>
        <Body>Português (Brasil) · {account?.profile?.timezone}</Body>
      </Card>
      <ThemePicker />
      <Body>{demo ? 'Reinicie a demonstração para apagar o perfil local e escolher outro tema.' : 'Seu perfil é privado. Só você pode acessar seus dados na conta.'}</Body>
      <Button
        label="Voltar"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <Button
        quiet
        label={demo ? 'Reiniciar demonstração' : 'Sair da conta'}
        disabled={busy}
        onPress={() =>
          Alert.alert(demo ? 'Reiniciar demonstração?' : 'Sair da conta?', message, [
            { text: 'Cancelar', style: 'cancel' },
            { text: demo ? 'Reiniciar' : 'Sair', style: 'destructive', onPress: logout },
          ])
        }
      />
    </Screen>
  );
}
