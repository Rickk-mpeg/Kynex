import { usePrefSync } from '../src/journey/preferenceStore';
import { GooglePhotoOffer } from '../src/features/AccountAvatar';
import { useBackgroundCloud } from '../src/features/cloudSession';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import { useSession, initialize, observe, trainingDatabase } from '../src/features/session';
import { subscribeTraining } from '../src/data/trainingChanges';
import { useRestAlerts } from '../src/strength/restAlerts';
import { Button, Body, useColors } from '../src/ui/kit';

export default function Layout() {
  const { account, ready, error, busy, recovery, online } = useSession();
  const c = useColors();
  const owner = ready && account?.profile && !recovery ? account.id : undefined;
  useRestAlerts(owner);
  usePrefSync(owner, online);
  useBackgroundCloud(owner, online);
  useEffect(() => {
    if (!owner) return;
    let disposed = false;
    let pending: ReturnType<typeof setTimeout>;
    const schedule = (key: string) => {
      if (key !== owner) return;
      clearTimeout(pending);
      pending = setTimeout(() => {
        void import('../src/photos/storage')
          .then(({ collectUnused }) =>
            !disposed ? collectUnused(trainingDatabase(), owner) : undefined,
          )
          .catch(() => console.warn('Photo cleanup unavailable'));
      }, 1500);
    };
    schedule(owner);
    const unsubscribe = subscribeTraining(schedule);
    return () => {
      disposed = true;
      clearTimeout(pending);
      unsubscribe();
    };
  }, [owner]);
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
      {owner && owner !== 'demo-local' && <GooglePhotoOffer key={owner} owner={owner} />}
      <StatusBar barStyle={c.bg === '#0F1015' ? 'light-content' : 'dark-content'} />
      <Stack
        key={owner ?? 'login'}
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
          <Stack.Screen name="configuracoes" />
          <Stack.Screen name="recuperacao" />
          <Stack.Screen name="loja" />
          <Stack.Screen name="progressao" />
          <Stack.Screen name="ofensiva" />
          <Stack.Screen name="ofensiva-amigos" />
          <Stack.Screen name="notificacoes" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
