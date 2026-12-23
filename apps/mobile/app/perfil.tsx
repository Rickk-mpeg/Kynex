import { BodyPicker } from '../src/journey/BodyPicker';
import { demo } from '../src/features/demo';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, Card, Screen, ThemePicker, Title } from '../src/ui/kit';
import { logout, useSession } from '../src/features/session';

export default function Profile() {
  const router = useRouter();
  const { account, busy, online } = useSession();
  const message = [
    demo
      ? 'O perfil, as fichas e todo o histórico de demonstração serão apagados.'
      : 'Seu perfil e tema serão apagados. Os treinos ficam neste aparelho, vinculados à sua conta.',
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
      <Button quiet label="Perfil de treino" onPress={() => router.push('/personal')} />
      <BodyPicker />
      <Body>
        {demo
          ? 'Seus treinos ficam neste aparelho. Reiniciar apaga todos os dados da demonstração.'
          : 'Seu perfil é privado. Fichas e treinos ficam apenas neste aparelho, sem cópia na nuvem.'}
      </Body>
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
