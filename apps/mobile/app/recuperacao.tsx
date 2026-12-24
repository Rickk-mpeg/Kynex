import { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { trainingDatabase, useSession } from '../src/features/session';
import { Screen, Card, Title, Body, Field, Button } from '../src/ui/kit';
import { Choices, Expand, Choice } from '../src/strength/parts';
import { repository } from '../src/strength/model';
type Note = {
  id: string;
  at: number;
  kind: string;
  note: string;
  session: string | null;
  exercise: string | null;
};
const kinds = ['Limitação', 'Sintoma ou desconforto', 'Orientação profissional', 'Evolução'];
export default function Journal() {
  const id = useSession().account?.id;
  return id ? <Entries key={id} owner={id} /> : null;
}
function Entries({ owner }: { owner: string }) {
  const db = trainingDatabase(),
    router = useRouter();
  const history = useMemo(() => repository(db, owner).journeyData().history, [db, owner]);
  const read = () =>
    db.getAllSync<Note>('SELECT * FROM recovery_notes WHERE owner=? ORDER BY at DESC', owner);
  const [notes, reload] = useState(read),
    [kind, choose] = useState(kinds[0]!),
    [note, set] = useState(''),
    [link, pick] = useState<{ session: string; exercise: string; label: string }>();
  function write(action: () => void) {
    try {
      action();
      reload(read());
    } catch {
      Alert.alert('Não foi possível atualizar o diário.');
    }
  }
  return (
    <Screen>
      <Button quiet label="‹ Voltar" onPress={() => router.back()} />
      <Title>Diário de recuperação</Title>
      <Body>
        Notas privadas neste aparelho. Não mudam seus treinos automaticamente. Para excluir um
        movimento, ajuste o perfil de treino no Personal.
      </Body>
      <Card>
        <Choices values={kinds} value={kind} pick={choose} />
        <Field
          multiline
          label="O que você quer registrar?"
          maxLength={1500}
          value={note}
          onChangeText={set}
        />
        <Expand name="Vincular a um exercício" detail={link?.label ?? 'Opcional'}>
          <Choice label="Sem vínculo" onPress={() => pick(undefined)} />
          {history.map((w) => (
            <Expand key={w.id} name={w.name} detail={new Date(w.ended!).toLocaleString('pt-BR')}>
              {w.entries
                .filter((e) => e.logs.some((l) => l.done))
                .map(({ exercise: e }) => (
                  <Choice
                    key={e.id}
                    label={e.name}
                    onPress={() =>
                      pick({ session: w.id, exercise: e.id, label: w.name + ' · ' + e.name })
                    }
                  />
                ))}
            </Expand>
          ))}
        </Expand>
        <Button
          disabled={!note.trim()}
          label="Salvar anotação"
          onPress={() =>
            write(() => {
              db.runSync(
                'INSERT INTO recovery_notes VALUES(?,?,?,?,?,?,?)',
                owner,
                randomUUID(),
                Date.now(),
                kind,
                note.trim(),
                link?.session ?? null,
                link?.exercise ?? null,
              );
              set('');
              pick(undefined);
            })
          }
        />
      </Card>
      {!notes.length && <Body>Nenhuma anotação ainda.</Body>}
      {notes.map((n) => {
        const w = history.find((x) => x.id === n.session);
        return (
          <Card key={n.id}>
            <Body strong>
              {n.kind} · {new Date(n.at).toLocaleString('pt-BR')}
            </Body>
            {w && (
              <Body>
                {w.name} · {w.entries.find((e) => e.exercise.id === n.exercise)?.exercise.name}
              </Body>
            )}
            <Body>{n.note}</Body>
            <Button
              quiet
              label="Excluir anotação"
              onPress={() =>
                Alert.alert('Excluir esta anotação?', undefined, [
                  { text: 'Cancelar' },
                  {
                    text: 'Excluir',
                    style: 'destructive',
                    onPress: () =>
                      write(() =>
                        db.runSync(
                          'DELETE FROM recovery_notes WHERE owner=? AND id=?',
                          owner,
                          n.id,
                        ),
                      ),
                  },
                ])
              }
            />
          </Card>
        );
      })}
    </Screen>
  );
}
export { RouteError as ErrorBoundary } from '../src/ui/RouteError';
