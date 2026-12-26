import { useCallback, useState, useEffect, useRef } from 'react';
import { Alert, Image, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Body } from '../ui/kit';
import { trainingDatabase, useSession } from '../features/session';
import { photos } from './repository';
export function WorkoutPhoto({ target, refresh }: { target: string; refresh?: () => void }) {
  const { account } = useSession();
  const [busy, set] = useState(false),
    [error, fail] = useState('');
  const [preview, show] = useState<string>();
  const resolve = useRef<(ok: boolean) => void>(() => {});
  function decide(ok: boolean) {
    resolve.current(ok);
    show(undefined);
  }
  const alive = useRef(true),
    lock = useRef(false);
  const [, reload] = useState(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      resolve.current(false);
    };
  }, []);
  useFocusEffect(
    useCallback(() => {
      reload((x) => x + 1);
    }, []),
  );
  if (!account) return null;
  const owner = account.id,
    repo = photos(trainingDatabase(), owner),
    uri = repo.uri(target);
  const save = async (remove = false, crop = true, camera = false) => {
    if (lock.current) return;
    lock.current = true;
    set(true);
    fail('');
    try {
      const { pickPhoto, collectUnused } = await import('./storage');
      if (!alive.current) return;
      if (remove) repo.replace(target);
      else {
        const message = await pickPhoto(
          owner,
          (next) => {
            if (!alive.current || repo.uri(target) !== uri) throw Error('stale');
            return repo.replace(target, next, !next.path.startsWith('data:'));
          },
          crop,
          (next) => {
            if (!alive.current || repo.uri(target) !== uri) throw Error('stale');
            repo.reserve(next);
          },
          camera,
          (path) =>
            new Promise<boolean>((accept) => {
              if (!alive.current) return accept(false);
              resolve.current = accept;
              show(path);
            }),
        );
        if (message) fail(message);
      }
      void collectUnused(trainingDatabase(), owner).catch(() =>
        console.warn('Photo cleanup deferred'),
      );
      if (alive.current) {
        refresh?.();
        reload((x) => x + 1);
      }
    } catch {
      fail('Não foi possível salvar a foto. Tente outra imagem.');
    } finally {
      lock.current = false;
      if (alive.current) set(false);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      {preview && (
        <>
          <Image
            accessibilityLabel="Prévia da nova foto"
            source={{ uri: preview }}
            style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }}
            resizeMode="contain"
          />
          <Button label="Salvar esta foto" onPress={() => decide(true)} />
          <Button quiet label="Cancelar" onPress={() => decide(false)} />
        </>
      )}
      {uri && !preview && (
        <Image
          source={{ uri }}
          accessibilityLabel="Foto local do treino"
          onError={() => fail('Imagem indisponível. Escolha outra foto.')}
          style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }}
          resizeMode="contain"
        />
      )}
      <Button
        quiet
        disabled={busy}
        label="Usar foto inteira da galeria"
        onPress={() => save(false, false)}
      />
      {!!error && <Body>{error}</Body>}
      <Button
        quiet
        disabled={busy}
        label={busy ? 'Salvando…' : uri ? 'Trocar foto' : 'Adicionar foto local'}
        onPress={() => save()}
      />
      <Button
        quiet
        disabled={busy}
        label="Tirar e recortar foto"
        onPress={() => save(false, true, true)}
      />
      {uri && (
        <Button
          quiet
          disabled={busy}
          label="Remover foto"
          onPress={() =>
            Alert.alert('Remover foto do treino?', undefined, [
              { text: 'Cancelar' },
              { text: 'Remover', style: 'destructive', onPress: () => save(true) },
            ])
          }
        />
      )}
    </View>
  );
}
