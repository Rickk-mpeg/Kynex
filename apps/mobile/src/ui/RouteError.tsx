import type { ErrorBoundaryProps } from 'expo-router';
import { Body, Button, Screen, Title } from './kit';

export function RouteError({ retry }: ErrorBoundaryProps) {
  return (
    <Screen>
      <Title>Não foi possível abrir esta tela.</Title>
      <Body>
        Confira o armazenamento do aparelho e tente novamente. Seus registros não serão redefinidos.
      </Body>
      <Button label="Tentar novamente" onPress={() => void retry()} />
    </Screen>
  );
}
