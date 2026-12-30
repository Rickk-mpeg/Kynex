import { profile } from '../../src/personal/profile';
import { Recorder } from '../../src/activity/Recorder';
import { tracks } from '../../src/activity/repository';
import { labels } from '../../src/personal/repository';
import { Ignition } from '../../src/journey/StreakCard';
import { dayKey } from '../../src/journey/dates';
import { streakStore } from '../../src/journey/streak';
import { streakActivity, validActivity } from '../../src/journey/rewards';

import { changed } from '../../src/data/trainingChanges';
import { useCallback, useMemo, useState } from 'react';
import { Alert, BackHandler } from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Screen, Title } from '../../src/ui/kit';
import { trainingDatabase, useSession } from '../../src/features/session';
import { Actions, Choice, Choices, Expand } from '../../src/strength/parts';
import { Library } from '../../src/strength/Library';
import { Editor } from '../../src/strength/Editor';
import { TemplateExport, TemplateImport, TemplateRevisions } from '../../src/strength/TemplateTransfer';
import { Preview, Session, Timer } from '../../src/strength/Session';
import { cancelRestNotification } from '../../src/strength/restAlerts';
import { LegacyPhotos, History, Summary } from '../../src/strength/History';
import {
  repository,
  start,
  type Exercise,
  type Template,
  type Workout,
  type WorkoutAction,
} from '../../src/strength/model';

const pages = ['Fichas', 'Cardio', 'Biblioteca', 'Histórico'];
export default function Activities() {
  const { account } = useSession();
  return account ? <Workspace key={account.id} owner={account.id} /> : null;
}
function Workspace({ owner }: { owner: string }) {
  const router = useRouter();
  const { event } = useLocalSearchParams<{ event?: string }>();
  const [eventId, link] = useState<string>();
  const repo = useMemo(() => repository(trainingDatabase(), owner), [owner]);
  const [data, setData] = useState(repo.read);
  const { templates, custom, active, history } = data;
  const [page, setPage] = useState(
    active ? 'Treino' : tracks(trainingDatabase(), owner).current() ? 'Cardio' : 'Fichas',
  );
  const [preview, setPreview] = useState<Template>();
  const [draft, setDraft] = useState<Template>();
  const [summary, setSummary] = useState<Workout>();
  const [lit, light] = useState<string>();
  function claimDay(id: string) {
    const now = Date.now();
    try {
      return streakStore(trainingDatabase(), owner).celebrate(id, now) ? dayKey(now) : undefined;
    } catch {
      // A gravação já terminou. Falhas na confirmação não devem repetir o salvamento.
      return undefined;
    }
  }
  const [free, setFree] = useState(false);
  const [archived, setArchived] = useState(false);
  const [importing, setImporting] = useState(false);
  function save(operation: () => void) {
    try {
      operation();
      setData(repo.read());
      changed(owner);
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
  function update(action: WorkoutAction) {
    if (!active) return;
    try {
      let priorAlert: string | undefined;
      const after = repo.change(active.id, (current) => {
        priorAlert = current.restAlert?.id;
        return action(current);
      });
      if (priorAlert !== after?.restAlert?.id) cancelRestNotification(priorAlert);
      // Only the active record can change here. A missing session means the view went stale.
      if (after) setData((previous) => ({ ...previous, active: after }));
      else setData(repo.read());
      changed(owner);
    } catch {
      Alert.alert('Alteração não salva', 'Tente novamente.');
    }
  }
  function openPreview(t: Template) {
    link(undefined);
    setPreview(t);
    setPage('Prévia');
  }
  const back = useCallback(() => {
    if (page === 'Escolher') setPage('Editar');
    else if (page === 'Editar')
      Alert.alert('Sair sem salvar?', 'As alterações desta ficha serão descartadas.', [
        { text: 'Continuar editando' },
        { text: 'Sair', onPress: () => setPage('Fichas') },
      ]);
    else if (repo.active()) {
      if (page !== 'Treino') setPage('Treino');
      else router.navigate('/');
    } else if (!pages.includes(page)) setPage('Fichas');
    else return false;
    return true;
  }, [page, repo, router]);
  useFocusEffect(
    useCallback(() => {
      setData(repo.read());
      if (event) {
        const t = repo.scheduled(event);
        router.setParams({ event: '' });
        if (repo.active()) {
          setPage('Treino');
          Alert.alert('Conclua o treino atual antes de iniciar outro.');
        } else if (!t) Alert.alert('Ficha indisponível.');
        else if (page === 'Editar' || page === 'Escolher')
          Alert.alert('Conclua a edição antes de abrir o treino.');
        else {
          setPreview(t);
          link(event);
          setPage('Prévia');
        }
      }
      const sub = BackHandler.addEventListener('hardwareBackPress', back);
      return () => sub.remove();
    }, [back, repo, event, router, page]),
  );
  const add = (e: Exercise) => save(() => repo.add(e));
  const planLabels =
    page === 'Fichas' && templates.some((t) => t.planId)
      ? labels(trainingDatabase(), owner)
      : undefined;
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
          label={choosing ? 'Voltar à ficha' : training ? 'Ir ao início sem encerrar' : 'Voltar'}
          onPress={back}
        />
      )}
      {page === 'Cardio' && (
        <Recorder owner={owner} done={id => {
          const day = id ? claimDay(id) : undefined;
          light(day);
          setPage(day ? 'Resumo GPS' : 'Histórico');
        }} />
      )}
      {page === 'Resumo GPS' && lit && (
        <>
          <Title>Atividade salva</Title>
          <Ignition owner={owner} day={lit} />
          <Button label="Ver histórico" onPress={() => setPage('Histórico')} />
        </>
      )}
      {page === 'Fichas' && (
        <>
          <Button
            label="Criar ficha"
            onPress={() =>
              edit({ id: randomUUID(), name: '', archived: false, revision: 0, entries: [] })
            }
          />
          {importing ? <TemplateImport custom={custom} cancel={() => setImporting(false)} save={(template) => {
            const ok = save(() => repo.save(template));
            if (ok) {
              setImporting(false);
              setArchived(false);
            }
            return ok;
          }} /> : <Button quiet label="Importar ficha" onPress={() => setImporting(true)} />}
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
              <Body>Comece pelo Personal ou escolha exercícios na biblioteca.</Body>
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
                detail={
                  (t.planId ? planLabels?.get(t.planId) + ' · ' : '') +
                  t.entries.length +
                  ' exercícios · versão ' +
                  t.revision
                }
              >
                {t.entries.map((e) => (
                  <Body key={e.exercise.id}>
                    {e.exercise.name} · {e.method}
                  </Body>
                ))}
                {!archived && <Button label="Visualizar treino" onPress={() => openPreview(t)} />}
                <Expand name="Histórico de versões" detail={'Versão ' + t.revision}>
                  <TemplateRevisions read={() => repo.revisions(t.id)} />
                </Expand>
                <Expand name="Exportar ficha" detail="JSON">
                  <TemplateExport template={t} custom={custom} />
                </Expand>

                <Actions>
                  {t.planId ? (
                    <Choice label="Editar no Personal" onPress={() => router.push('/personal')} />
                  ) : (
                    <Choice label="Editar" onPress={() => edit(t)} />
                  )}
                  <Choice
                    label="Duplicar"
                    onPress={() => {
                      if (
                        save(() =>
                          trainingDatabase().withTransactionSync(() => {
                            const id = randomUUID();
                            repo.save({
                              ...t,
                              planId: undefined,
                              planName: undefined,
                              planRevision: undefined,
                              id,
                              revision: 0,
                              name: t.name + ' (cópia)',
                              archived: false,
                            });
                          }),
                        )
                      )
                        setArchived(false);
                    }}
                  />
                  {!t.planId && (
                    <>
                      <Choice
                        label={archived ? 'Restaurar' : 'Arquivar'}
                        onPress={() => {
                          if (save(() => repo.save({ ...t, archived: !archived })))
                            setArchived(false);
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
                    </>
                  )}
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
              openPreview(draft);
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
          registerActivity={
            !choosing && !active
              ? (exercise) =>
                  openPreview({
                    standalone: true,
                    id: randomUUID(),
                    revision: 0,
                    name: 'Avulso · ' + exercise.name,
                    archived: false,
                    entries: [
                      { exercise, method: 'Tradicional', protocol: '', sets: '', rest: '' },
                    ],
                  })
              : undefined
          }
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
      {page === 'Prévia' && preview && (
        <Preview
          plan={preview}
          history={history}
          blocked={!!active}
          begin={() => {
            if (save(() => repo.begin({ ...start(randomUUID(), preview, Date.now()), eventId })))
              setPage('Treino');
          }}
        />
      )}
      {training && (
        <Session
          preferences={profile(trainingDatabase(), owner).read()}
          workout={training}
          update={update}
          history={history}
          discard={() => {
            if (save(() => repo.discard(training.id))) {
              cancelRestNotification(training.restAlert?.id);
              setPage('Fichas');
            }
          }}
          finish={() => {
            if (save(() => setSummary(repo.finish(training, Date.now())))) {
              cancelRestNotification(training.restAlert?.id);
              light(claimDay(training.id));
              setPage('Resumo');
            }
          }}
        />
      )}
      {page === 'Resumo' && summary && (
        <>
          <Title>{validActivity(summary) ? 'Treino concluído' : 'Registro parcial'}</Title>
          {lit && <Ignition owner={owner} day={lit} />}
          {streakStore(trainingDatabase(), owner).gamificationEnabled() && !validActivity(summary) && streakActivity(summary) && (
            <Body>Atividade registrada na ofensiva. O registro parcial não equivale à ficha completa.</Body>
          )}
          <Summary workout={summary} />
          <Button label="Ver histórico" onPress={() => setPage('Histórico')} />
        </>
      )}
      {page === 'Histórico' && (
        <>
          <LegacyPhotos owner={owner} templates={templates} />
          <History owner={owner} history={history} />
        </>
      )}
    </Screen>
  );
}
