import { useState } from 'react';
import { Alert } from 'react-native';
import { remote } from '../data/remote';
import { trainingDatabase } from '../features/session';
import { changed } from '../data/trainingChanges';
import { Card, Body, Button } from '../ui/kit';
export function Archive({ owner, disabled }: { owner: string; disabled: boolean }) {
  const [busy, wait] = useState(false);
  async function run(clear: boolean) {
    wait(true);
    try {
      const client = remote();
      if (clear) {
        if ((await client.auth.getUser()).data.user?.id !== owner) throw Error();
        const { error } = await client.from('activity_archive').delete().eq('owner', owner);
        if (error) throw error;
        Alert.alert('Cópia apagada.');
      } else {
        const { exchange } = await import('./archive');
        const result = await exchange(trainingDatabase(), owner, client);
        changed(owner);
        Alert.alert(
          'Histórico atualizado',
          result.sent + ' enviados · ' + result.received + ' recebidos.',
        );
      }
    } catch {
      Alert.alert(
        'Operação incompleta',
        'Confira a conexão e a conta. Se houver conflito de versões, os dados locais serão preservados. Tente novamente.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <Card>
      <Body strong>Histórico privado</Body>
      <Body>
        Sincronize registros concluídos com a mesma conta. Fichas, rotas GPS, fotos e notas ficam
        neste aparelho.
      </Body>
      <Button
        label={busy ? 'Aguarde…' : 'Sincronizar histórico'}
        disabled={busy || disabled}
        onPress={() =>
          Alert.alert(
            'Sincronizar com esta conta?',
            'Envia nomes de treinos, exercícios, séries, cargas, esforço, datas, distâncias e tempos. Incorpora os registros novos da conta ao histórico deste aparelho.',
            [{ text: 'Cancelar' }, { text: 'Sincronizar', onPress: () => void run(false) }],
          )
        }
      />
      <Button
        quiet
        label="Apagar cópia na nuvem"
        disabled={busy || disabled}
        onPress={() =>
          Alert.alert(
            'Apagar histórico da nuvem?',
            'Os aparelhos manterão seus registros. Sincronizar novamente enviará os registros locais.',
            [
              { text: 'Cancelar' },
              { text: 'Apagar cópia', style: 'destructive', onPress: () => void run(true) },
            ],
          )
        }
      />
    </Card>
  );
}
