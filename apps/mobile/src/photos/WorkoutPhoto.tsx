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
  const alive = useRef(true),
    lock = useRef(false);
  const [, reload] = useState(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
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
  const save = async (remove = false, crop = false) => {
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
            return repo.replace(target, next, true);
          },
          crop,
          (next) => {
            if (!alive.current || repo.uri(target) !== uri) throw Error('stale');
            repo.reserve(next);
          },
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
      {uri && (
        <Image
          source={{ uri }}
          accessibilityLabel="Foto local do treino"
          onError={() => fail('Imagem indisponível. Escolha outra foto.')}
          style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }}
          resizeMode="contain"
        />
      )}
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
        label="Escolher e recortar foto"
        onPress={() => save(false, true)}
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
