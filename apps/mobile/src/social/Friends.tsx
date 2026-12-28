import { useRouter } from 'expo-router';
import { Body, Button } from '../ui/kit';

export function Friends() {
  return null;
}

export function DuoManager() {
  const router = useRouter();
  return (
    <>
      <Body>Ofensivas de amigos disponíveis na versão web.</Body>
      <Button label="PESSOAL" onPress={() => router.dismissTo('/ofensiva')} />
    </>
  );
}
