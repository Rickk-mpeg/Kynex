import { useState, useCallback, useMemo } from 'react';
import { Alert, BackHandler, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, Button, Card, Field, Screen, Title } from '../ui/kit';
import { weighted } from '../strength/modality';
import { validTemplate, latestLoad } from '../strength/model';
import { ExerciseInfo } from '../strength/ExerciseInfo';
import { Actions, Choice, Expand } from '../strength/parts';
import { Editor } from '../strength/Editor';
import { Library } from '../strength/Library';
import { catalog } from '../strength/catalog';
import { repository, type Template, type Exercise } from '../strength/model';
import { trainingDatabase } from '../features/session';
import { plans } from './repository';
import { profile, splits, validate, weekdays, type Plan } from './profile';
import {
  analyze,
  blankEntry,
  generate,
  minutes,
  replaceExercise,
  splitFor,
  needsReview,
} from './generator';
import { ProfileEditor } from './ProfileEditor';

export function Dashboard({ owner }: { owner: string }) {
  const router = useRouter();
  const db = trainingDatabase();
  const store = useMemo(() => plans(db, owner, randomUUID), [db, owner]);
  const settings = useMemo(() => profile(db, owner), [db, owner]);
  const repo = useMemo(() => repository(db, owner), [db, owner]);
  const read = useCallback(
    () => ({
      p: settings.read(),
      all: store.list(),
      ...repo.read(),
    }),
    [settings, store, repo],
  );
  const [{ p, all, templates, history, custom }, reload] = useState(read);
  useFocusEffect(
    useCallback(() => {
      reload(read());
    }, [read]),
  );
  const [editing, edit] = useState(false),
    [draft, set] = useState<Plan>(),
    [details, explain] = useState<string[]>([]);
  const [index, select] = useState<number>(),
    [replace, pick] = useState<number>();
  const [message, notify] = useState('');
  const missing = validate(p);
  const library = [...catalog, ...custom];
  const session = index === undefined ? undefined : draft?.sessions[index];
  const back = useCallback(() => {
    if (replace !== undefined) pick(undefined);
    else if (session) select(undefined);
    else if (draft || editing)
      Alert.alert('Sair sem salvar?', 'As alterações serão descartadas.', [
        { text: 'Cancelar' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: () => {
            set(undefined);
            edit(false);
            explain([]);
          },
        },
      ]);
    else return false;
    return true;
  }, [draft, editing, replace, session]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', back);
      return () => sub.remove();
    }, [back]),
  );
  function attempt(action: () => void, success = '') {
    try {
      action();
      notify(success);
      reload(read());
      return true;
    } catch {
      Alert.alert(
        'Não foi possível salvar',
        'Confira os dados e o armazenamento. Reabra o plano se ele foi alterado.',
      );
      return false;
    }
  }
  function create(split?: string) {
    if (missing) {
      Alert.alert('Complete seu perfil', missing);
      return;
    }
    const result = generate(p, history, split);
    if (
      !result.plan.sessions.length ||
      result.plan.sessions.some((s) => !s.template.entries.length)
    ) {
      Alert.alert(
        'Sem ficha compatível',
        'Revise tempo, equipamentos ou divisão. Suas restrições foram mantidas.',
      );
      return;
    }
    if (draft)
      result.plan.sessions.forEach((s) => {
        const previous = draft.sessions.find((x) => x.day === s.day);
        if (previous)
          s.template = {
            ...s.template,
            id: previous.template.id,
            revision: previous.template.revision,
          };
      });
    set({
      ...result.plan,
      active: true,
      ...(draft
        ? { name: draft.name, id: draft.id, revision: draft.revision, active: draft.active }
        : {}),
    });
    explain([...result.warnings, ...result.reasons]);
  }
  function change(t: Template) {
    if (draft)
      set({
        ...draft,
        sessions: draft.sessions.map((s, i) => (i === index ? { ...s, template: t } : s)),
      });
  }
  function choose(e: Exercise) {
    if (!session) return;
    const t = session.template;
    if (t.entries.some((x) => x.exercise.id === e.id))
      return Alert.alert('Este exercício já está na ficha');
    if (needsReview(e, p))
      return Alert.alert('Revise suas restrições antes de adicionar este exercício.');
    const apply = () => {
      change(
        replace === -1
          ? { ...t, entries: [...t.entries, blankEntry(e)] }
          : replaceExercise(t, replace!, e),
      );
      pick(undefined);
    };
    if (replace !== -1) {
      Alert.alert(
        'Substituir exercício?',
        'O método, as séries e o descanso da prévia serão redefinidos para o novo exercício.',
        [{ text: 'Cancelar' }, { text: 'Substituir', onPress: apply }],
      );
    } else apply();
  }
  const backButton = <Button label="Voltar" quiet onPress={back} />;
  if (editing)
    return (
      <Screen tab>
        {backButton}
        <ProfileEditor
          initial={p}
          library={library}
          save={(next) =>
            attempt(
              () => {
                settings.save(next, !!validate(next));
                edit(false);
              },
              validate(next)
                ? 'Rascunho salvo. Complete o perfil para gerar um plano.'
                : 'Perfil salvo neste aparelho.',
            )
          }
        />
      </Screen>
    );
  if (draft && session)
    return (
      <Screen tab key={replace === undefined ? 'form' : 'choose'}>
        {backButton}
        {replace !== undefined ? (
          <Library custom={custom} select={choose} save={(e) => attempt(() => repo.add(e))} />
        ) : (
          <>
            <Title>{weekdays[session.day]}</Title>
            <Editor
              plan={session.template}
              free={false}
              change={change}
              add={() => pick(-1)}
              replace={pick}
              confirm="Concluir edição"
              save={() => select(undefined)}
            />
          </>
        )}
      </Screen>
    );
  if (draft) {
    const invalid =
      !draft.sessions.length ||
      new Set(draft.sessions.map((s) => s.day)).size !== draft.sessions.length ||
      draft.sessions.some(
        (s) =>
          !validTemplate(s.template) || s.template.entries.some((e) => needsReview(e.exercise, p)),
      );
    const persist = () =>
      attempt(
        () => {
          store.save(draft);
          set(undefined);
          explain([]);
        },
        draft.active
          ? 'Plano salvo e Agenda atualizada.'
          : 'Plano inativo salvo. Ative para incluir na Agenda.',
      );
    const original = all.find((plan) => plan.id === draft.id);
    return (
      <Screen tab key="preview">
        {backButton}
        <Title>Prévia do plano</Title>
        <Field
          label="Nome do plano"
          maxLength={80}
          value={draft.name}
          onChangeText={(name) => set({ ...draft, name })}
        />
        <Body strong>Divisão · {draft.split}</Body>
        <Actions>
          {splits.map((s) => (
            <Choice
              key={s}
              label={s}
              selected={draft.split === s}
              onPress={() =>
                Alert.alert(
                  'Gerar outra divisão?',
                  'Os exercícios desta prévia serão substituídos. O plano salvo será preservado até a confirmação.',
                  [{ text: 'Cancelar' }, { text: 'Gerar', onPress: () => create(s) }],
                )
              }
            />
          ))}
        </Actions>
        {!!details.length && (
          <Expand name="Como foi montado" detail="Critérios da sugestão inicial">
            {details.map((r, i) => (
              <Body key={i}>{r}</Body>
            ))}
          </Expand>
        )}
        {draft.sessions.map(({ day, template: t }, i) => (
          <Card key={i}>
            <Body strong>
              {weekdays[day]} · {t.name}
            </Body>
            <Body>Estimativa · {minutes(t.entries)} min</Body>
            <Actions>
              {weekdays.map((w, j) => (
                <Choice
                  key={w}
                  label={w.slice(0, 3)}
                  selected={day === j}
                  onPress={() =>
                    set({
                      ...draft,
                      sessions: draft.sessions.map((s, k) =>
                        k === i ? { ...s, day: j } : s.day === j ? { ...s, day } : s,
                      ),
                    })
                  }
                />
              ))}
            </Actions>
            {t.entries.map((e) => (
              <Expand key={e.exercise.id} name={e.exercise.name} detail="Execução e histórico">
                <ExerciseInfo exercise={e.exercise} />
                <Body>
                  {e.exercise.name} · {e.sets ? e.sets + ' séries' : 'Séries livres'}
                  {e.plannedSeconds
                    ? ' · ' + e.plannedSeconds + ' s'
                    : e.plannedReps
                      ? ' · ' + e.plannedReps + ' rep.'
                      : ''}
                </Body>
                {weighted(e.exercise) && (
                  <LoadHint
                    history={history}
                    id={e.exercise.id}
                    beginner={p.level === 'Iniciante'}
                  />
                )}
              </Expand>
            ))}
            {!t.entries.length && (
              <Body>Sem opções compatíveis. Revise a divisão ou adicione um exercício.</Body>
            )}
            {analyze(t, p).map((v, k) => (
              <Body key={k}>{v}</Body>
            ))}
            <Button quiet label="Editar ficha" onPress={() => select(i)} />
          </Card>
        ))}
        <Body>
          O tempo real pode variar. A estimativa inclui transições e descanso entre séries. Com
          séries livres, a estimativa considera três séries por exercício. Nenhuma repetição ou
          carga é preenchida automaticamente.
        </Body>
        {invalid && <Body>Revise fichas vazias ou restrições antes de salvar.</Body>}
        <Choice
          label="Repetir semanalmente na Agenda"
          selected={draft.active}
          onPress={() => set({ ...draft, active: !draft.active })}
        />
        <Button
          disabled={!!invalid || !draft.name.trim()}
          label="Salvar plano"
          onPress={() => {
            if (original?.active)
              Alert.alert(
                'Atualizar a Agenda?',
                draft.active
                  ? 'Os próximos treinos serão atualizados. O histórico será preservado.'
                  : 'Os próximos eventos deste plano serão retirados da Agenda.',
                [{ text: 'Cancelar' }, { text: 'Salvar', onPress: persist }],
              );
            else persist();
          }}
        />
      </Screen>
    );
  }
  return (
    <Screen tab key="home">
      <Title>Personal</Title>
      {!!message && <Body strong>{message}</Body>}
      <Card>
        <Body strong>Meu perfil de treino</Body>
        {!!missing && <Body>Perfil incompleto</Body>}
        {!!p.secondary.length && <Body>Secundários · {p.secondary.join(' · ')}</Body>}
        <Body>
          {[
            p.primary,
            p.level,
            p.days.length ? p.days.length + ' dia(s) por semana' : '',
            p.minutes ? p.minutes + ' min' : '',
          ]
            .filter(Boolean)
            .join(' · ') || 'Configure seus objetivos e sua disponibilidade.'}
        </Body>
        {!!p.days.length && <Body>{p.days.join(' · ')}</Body>}
        <Button quiet label="Editar perfil de treino" onPress={() => edit(true)} />
      </Card>
      <Card>
        <Body strong>Divisão sugerida</Body>
        <Body>
          {missing ||
            splitFor(p) +
              ' · ' +
              p.days.length +
              ' dia(s), ' +
              p.level.toLowerCase() +
              (p.full ? ', preferência por corpo inteiro.' : '.')}
        </Body>
        <Body>
          As sugestões organizam sua rotina. Revise cada exercício e respeite os dias de descanso.
        </Body>
        <Button disabled={!!missing} label="Gerar plano" onPress={() => create()} />
      </Card>
      <Title>Meus planos</Title>
      {!all.length && (
        <Body>Nenhum plano salvo. Gere uma prévia ou aproveite uma ficha existente.</Body>
      )}
      {all.map((plan) => (
        <Expand
          key={plan.id}
          name={plan.name}
          detail={
            (plan.active ? 'Ativo' : 'Inativo') + ' · ' + plan.split + ' · versão ' + plan.revision
          }
        >
          {plan.sessions.map((s) => (
            <View key={s.day} style={{ gap: 6 }}>
              <Body strong>
                {weekdays[s.day]} · {s.template.name}
              </Body>
              {analyze(s.template, p).map((v, k) => (
                <Body key={k}>{v}</Body>
              ))}
            </View>
          ))}
          <Actions>
            <Choice
              label="Editar plano"
              onPress={() => {
                explain([]);
                set(plan);
              }}
            />
            <Choice
              label="Duplicar"
              onPress={() =>
                attempt(() => store.duplicate(plan), 'Cópia salva como plano inativo.')
              }
            />
            <Choice
              label={plan.active ? 'Desativar' : 'Ativar'}
              onPress={() =>
                Alert.alert(
                  plan.active ? 'Desativar plano?' : 'Ativar plano?',
                  plan.active
                    ? 'Os próximos eventos deste plano serão retirados da Agenda.'
                    : 'A agenda será renovada semanalmente enquanto o plano estiver ativo.',
                  [
                    { text: 'Cancelar' },
                    {
                      text: 'Confirmar',
                      onPress: () =>
                        attempt(() => store.activate(plan.id, !plan.active), 'Agenda atualizada.'),
                    },
                  ],
                )
              }
            />
            <Choice
              label="Usar somente este"
              onPress={() =>
                Alert.alert(
                  'Trocar plano?',
                  'Os demais planos serão desativados e seus próximos eventos sairão da Agenda.',
                  [
                    { text: 'Cancelar' },
                    {
                      text: 'Confirmar',
                      onPress: () =>
                        attempt(() => store.activate(plan.id, true, true), 'Plano selecionado.'),
                    },
                  ],
                )
              }
            />
          </Actions>
        </Expand>
      ))}
      <Button quiet label="Abrir Atividades" onPress={() => router.push('/atividades')} />
      <Title>Analisar treino</Title>
      {all.length > 0 && <Body>Abra um plano acima para conferir as sugestões de cada ficha.</Body>}
      {!templates.length && (
        <Body>Crie uma ficha em Atividades para analisar sua organização.</Body>
      )}
      {templates
        .filter((t) => !t.planId)
        .map((t) => {
          const notices = analyze(t, p);
          return (
            <Expand
              key={t.id}
              name={t.name}
              detail={
                minutes(t.entries) + ' min estimados · ' + notices.length + ' ponto(s) para revisar'
              }
            >
              {notices.map((v, k) => (
                <Body key={k}>{v}</Body>
              ))}
              {!notices.length && (
                <Body>Nenhum conflito identificado pelas regras disponíveis.</Body>
              )}
              <Button
                quiet
                label="Revisar como novo plano"
                onPress={() => {
                  explain([]);
                  set({
                    id: '',
                    name: t.name,
                    split: 'Personalizado',
                    revision: 0,
                    active: false,
                    sessions: [
                      { day: Math.max(0, weekdays.indexOf(p.days[0] ?? '')), template: t },
                    ],
                  });
                }}
              />
            </Expand>
          );
        })}
    </Screen>
  );
}

function LoadHint({
  history,
  id,
  beginner,
}: {
  history: import('../strength/model').Workout[];
  id: string;
  beginner: boolean;
}) {
  const last = latestLoad(history, id)?.value;
  if (!last) return <Body>Sem carga anterior. Defina a carga com orientação profissional.</Body>;
  const recent = history
    .flatMap((w) => w.entries.filter((x) => x.exercise.id === id && x.logs.some((l) => l.done)))
    .slice(0, 2);
  const review =
    !beginner &&
    recent.length === 2 &&
    recent.every(
      (e) => e.effort === 'Leve' && e.sets && e.logs.filter((l) => l.done).length >= Number(e.sets),
    );
  return (
    <Body>
      Última carga · {last} kg.{' '}
      {review
        ? 'As últimas duas metas foram registradas como leves. Se desejar, revise a progressão com seu treinador.'
        : 'Use o histórico como referência. Você pode manter ou reduzir a carga.'}
    </Body>
  );
}
