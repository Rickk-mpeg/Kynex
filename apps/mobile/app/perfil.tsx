import { BodyPicker } from '../src/journey/BodyPicker';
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
    Platform.OS === 'web'
      ? 'Apaga definitivamente deste navegador o perfil, planos, Agenda, fotos, treinos em andamento, rotas, histórico, diário, XP e itens. O Social é separado.'
      : demo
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
        {journey && account && wallet(trainingDatabase(), account.id).inventory('title') > 0 && (
          <Body>No meu ritmo</Body>
        )}
        <Body>Português (Brasil) · {account?.profile?.timezone}</Body>
      </Card>
      <Button label="Diário de recuperação" onPress={() => router.push('/recuperacao')} />
      <Button label="Loja de recompensas" onPress={() => router.push('/loja')} />
      <ThemePicker />
      <Button quiet label="Perfil de treino" onPress={() => router.push('/personal')} />
      <BodyPicker />
      <Body>
        {Platform.OS === 'web'
          ? 'Seus treinos ficam neste navegador. Saia do Social antes de apagar dados locais. Guarde sua chave privada.'
          : demo
            ? 'Seus treinos ficam neste aparelho. Reiniciar apaga todos os dados da demonstração.'
            : 'Seu perfil é privado. Fichas e treinos ficam apenas neste aparelho, sem cópia na nuvem.'}
      </Body>
      <Button
        label="Voltar"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <Button
        quiet
        label={
          Platform.OS === 'web'
            ? 'Apagar dados locais'
            : demo
              ? 'Reiniciar demonstração'
              : 'Sair da conta'
        }
        disabled={busy}
        onPress={() =>
          Platform.OS === 'web' && localStorage.getItem('kynex.social.session.v1')
            ? Alert.alert(
                'Abra o Social',
                'Saia do Social ou exclua o perfil social antes de apagar os dados locais.',
              )
            : Alert.alert(
                Platform.OS === 'web'
                  ? 'Apagar dados locais?'
                  : demo
                    ? 'Reiniciar demonstração?'
                    : 'Sair da conta?',
                message,
                [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text:
                      Platform.OS === 'web'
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
