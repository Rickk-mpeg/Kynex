import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import { useSession, initialize, observe } from '../src/features/session';
import { useRestAlerts } from '../src/strength/restAlerts';
import { Button, Body, useColors } from '../src/ui/kit';

export default function Layout() {
  const { account, ready, error, busy, recovery } = useSession();
  const c = useColors();
  useRestAlerts(ready && account?.profile && !recovery ? account.id : undefined);
  useEffect(() => {
    initialize();
    return observe();
  }, []);
  if (!ready)
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 32, backgroundColor: c.bg }}>
        {error ? (
          <>
            <Body>Não foi possível abrir os dados deste aparelho.</Body>
            <Button label="Tentar novamente" onPress={initialize} disabled={busy} />
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Abrindo KYNEX" color={c.accent} />
        )}
      </View>
    );
  const signedIn = !!account?.profile && !recovery;
  return (
    <>
      <StatusBar barStyle={c.bg === '#0F1015' ? 'light-content' : 'dark-content'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="conta" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="perfil" />
          <Stack.Screen name="progressao" />
          <Stack.Screen name="ofensiva" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
