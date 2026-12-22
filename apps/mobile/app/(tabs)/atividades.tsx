import { useCallback, useMemo, useState } from 'react';
import { Alert, BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Screen, Title } from '../../src/ui/kit';
import { trainingDatabase, useSession } from '../../src/features/session';
import { Actions, Choice, Choices, Expand } from '../../src/strength/parts';
import { Library } from '../../src/strength/Library';
import { Editor } from '../../src/strength/Editor';
import { Session, Timer } from '../../src/strength/Session';
import { History, Summary } from '../../src/strength/History';
import {
  repository,
  start,
  type Exercise,
  type Template,
  type Workout,
} from '../../src/strength/model';

const pages = ['Fichas', 'Biblioteca', 'Histórico'];
export default function Activities() {
  const { account } = useSession();
  return account ? <Workspace key={account.id} owner={account.id} /> : null;
}
function Workspace({ owner }: { owner: string }) {
  const repo = useMemo(() => repository(trainingDatabase(), owner), [owner]);
  const [data, setData] = useState(repo.read);
  const { templates, custom, active, history } = data;
  const [page, setPage] = useState(active ? 'Treino' : 'Fichas');
  const [draft, setDraft] = useState<Template>();
  const [summary, setSummary] = useState<Workout>();
  const [free, setFree] = useState(false);
  const [archived, setArchived] = useState(false);
  function save(operation: () => void) {
    try {
      operation();
      setData(repo.read());
      return true;
    } catch {
      Alert.alert(
        'Não foi possível salvar',
        'Confira o armazenamento do aparelho e tente novamente.',
      );
      return false;
    }
  }
  function edit(plan: Template, sessionOnly = false) {
    setFree(sessionOnly);
    setDraft(plan);
    setPage('Editar');
  }
  function update(w: Workout) {
    try {
      repo.update(w);
      setData({ ...data, active: w });
    } catch {
      Alert.alert('Alteração não salva', 'Tente novamente.');
    }
  }
  const back = useCallback(() => {
    if (page === 'Escolher') setPage('Editar');
    else if (page === 'Editar')
      Alert.alert('Sair sem salvar?', 'As alterações desta ficha serão descartadas.', [
        { text: 'Continuar editando' },
        { text: 'Sair', onPress: () => setPage('Fichas') },
      ]);
    else if (!pages.includes(page)) setPage('Fichas');
    else return false;
    return true;
  }, [page]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', back);
      return () => sub.remove();
    }, [back]),
  );
  const add = (e: Exercise) => save(() => repo.add(e));
  const choosing = page === 'Escolher';
  const training = page === 'Treino' && active;
  return (
    <Screen
      key={page}
      tab
      pinned={training ? <Timer workout={training} update={update} /> : undefined}
    >
      {pages.includes(page) ? (
        <>
          <Title>Atividades</Title>
          {active && (
            <Button label={'Continuar · ' + active.name} onPress={() => setPage('Treino')} />
          )}
          <Choices values={pages} value={page} pick={setPage} />
        </>
      ) : (
        <Button
          quiet
          label={choosing ? 'Voltar à ficha' : training ? 'Ver fichas sem encerrar' : 'Voltar'}
          onPress={back}
        />
      )}
      {page === 'Fichas' && (
        <>
          <Button
            label="Criar ficha"
            onPress={() =>
              edit({ id: randomUUID(), name: '', archived: false, revision: 0, entries: [] })
            }
          />
          {!active && (
            <Button
              quiet
              label="Treino livre"
              onPress={() =>
                edit(
                  {
                    id: randomUUID(),
                    name: 'Treino livre',
                    archived: false,
                    revision: 0,
                    entries: [],
                  },
                  true,
                )
              }
            />
          )}
          {!templates.length && (
            <Card>
              <Body strong>Nenhuma atividade</Body>
              <Body>Crie uma ficha vazia e escolha os exercícios na biblioteca.</Body>
            </Card>
          )}
          {templates.some((t) => t.archived) && (
            <Button
              quiet
              label={archived ? 'Ver fichas ativas' : 'Ver arquivadas'}
              onPress={() => setArchived(!archived)}
            />
          )}
          {templates
            .filter((t) => t.archived === archived)
            .map((t) => (
              <Expand
                key={t.id}
                name={t.name}
                detail={t.entries.length + ' exercícios · versão ' + t.revision}
              >
                {t.entries.map((e) => (
                  <Body key={e.exercise.id}>
                    {e.exercise.name} · {e.method}
                  </Body>
                ))}
                {!archived && (
                  <Button
                    label="Iniciar treino"
                    disabled={!!active || !t.entries.length}
                    onPress={() => {
                      if (save(() => repo.begin(start(randomUUID(), t, Date.now()))))
                        setPage('Treino');
                    }}
                  />
                )}
                <Actions>
                  <Choice label="Editar" onPress={() => edit(t)} />
                  <Choice
                    label="Duplicar"
                    onPress={() => {
                      if (
                        save(() =>
                          repo.save({
                            ...t,
                            id: randomUUID(),
                            revision: 0,
                            name: t.name + ' (cópia)',
                            archived: false,
                          }),
                        )
                      )
                        setArchived(false);
                    }}
                  />
                  <Choice
                    label={archived ? 'Restaurar' : 'Arquivar'}
                    onPress={() => {
                      if (save(() => repo.save({ ...t, archived: !archived }))) setArchived(false);
                    }}
                  />
                  <Choice
                    label="Excluir"
                    onPress={() =>
                      Alert.alert(
                        'Excluir ficha definitivamente?',
                        t.name + ' e suas versões serão apagadas. O histórico será mantido.',
                        [
                          { text: 'Cancelar' },
                          {
                            text: 'Excluir',
                            style: 'destructive',
                            onPress: () => {
                              if (save(() => repo.deleteTemplate(t.id))) setArchived(false);
                            },
                          },
                        ],
                      )
                    }
                  />
                </Actions>
              </Expand>
            ))}
        </>
      )}
      {page === 'Editar' && draft && (
        <Editor
          free={free}
          plan={draft}
          change={setDraft}
          add={() => setPage('Escolher')}
          save={() => {
            if (free) {
              if (save(() => repo.begin(start(randomUUID(), draft, Date.now())))) setPage('Treino');
              return;
            }
            if (save(() => repo.save({ ...draft, name: draft.name.trim() }))) {
              setArchived(draft.archived);
              setPage('Fichas');
            }
          }}
        />
      )}
      {(page === 'Biblioteca' || choosing) && (
        <Library
          custom={custom}
          save={add}
          select={
            choosing && draft
              ? (exercise) => {
                  if (draft.entries.some((e) => e.exercise.id === exercise.id))
                    return Alert.alert('Este exercício já está na ficha');
                  edit(
                    {
                      ...draft,
                      entries: [
                        ...draft.entries,
                        { exercise, method: 'Tradicional', sets: '', rest: '', protocol: '' },
                      ],
                    },
                    free,
                  );
                }
              : undefined
          }
        />
      )}
      {training && (
        <Session
          workout={training}
          update={update}
          history={history}
          discard={() => {
            if (save(() => repo.discard(training.id))) setPage('Fichas');
          }}
          finish={() => {
            if (save(() => setSummary(repo.finish(training, Date.now())))) setPage('Resumo');
          }}
        />
      )}
      {page === 'Resumo' && summary && (
        <>
          <Title>Treino concluído</Title>
          <Summary workout={summary} />
          <Button label="Ver histórico" onPress={() => setPage('Histórico')} />
        </>
      )}
      {page === 'Histórico' && <History history={history} />}
    </Screen>
  );
}
