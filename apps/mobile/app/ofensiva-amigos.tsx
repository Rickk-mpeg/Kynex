import { useRouter } from 'expo-router';
import { Button, Screen, Title } from '../src/ui/kit';
import { DuoManager } from '../src/social/Friends';

export default function StreakFriends() {
  const router = useRouter();
  const personal = () => router.dismissTo('/ofensiva');
  return (
    <Screen>
      <Button label="‹ Voltar" quiet onPress={() => router.canGoBack() ? router.back() : personal()} />
      <Title>Ofensivas em dupla</Title>
      <DuoManager />
    </Screen>
  );
}

export { RouteError as ErrorBoundary } from '../src/ui/RouteError';
