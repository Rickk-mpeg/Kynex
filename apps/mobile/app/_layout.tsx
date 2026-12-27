import { demo } from '../src/features/demo';
import { remote } from '../src/data/remote';
import { synchronize, status } from '../src/data/cloud';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import {
  refreshLocal,
  useSession,
  initialize,
  observe,
  trainingDatabase,
} from '../src/features/session';
import { changed, subscribeTraining } from '../src/data/trainingChanges';
import { useRestAlerts } from '../src/strength/restAlerts';
import { Button, Body, useColors } from '../src/ui/kit';

export default function Layout() {
  const { account, ready, error, busy, recovery, online } = useSession();
  const c = useColors();
  const owner = ready && account?.profile && !recovery ? account.id : undefined;
  useRestAlerts(owner);
  useEffect(() => {
    if (!owner || demo || !online) return;
    let alive = true;
    const db = trainingDatabase();
    async function run() {
      if (!owner || !alive) return;
      try {
        if (!status(db, owner).enabled) return;
        const n = await synchronize(db, owner, remote(), false, () => alive);
        if (n && alive) {
          refreshLocal(owner);
          changed(owner);
        }
      } catch {
        /* retry and failure status persist in SQLite */
      }
    }
    let task = setTimeout(run, 1000);
    const unsubscribe = subscribeTraining((key) => {
      if (key !== owner) return;
      clearTimeout(task);
      task = setTimeout(run, 2000);
    });
    const timer = setInterval(run, 60000);
    return () => {
      alive = false;
      clearTimeout(task);
      clearInterval(timer);
      unsubscribe();
    };
  }, [owner, online]);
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
          <Stack.Screen name="recuperacao" />
          <Stack.Screen name="loja" />
          <Stack.Screen name="progressao" />
          <Stack.Screen name="ofensiva" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
