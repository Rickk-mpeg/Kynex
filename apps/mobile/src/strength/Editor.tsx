import { View } from 'react-native';
import { Body, Button, Field } from '../ui/kit';
import { validTargets, methods, type Entry, type Template } from './model';
import { Expand, Actions, Choices, Choice } from './parts';

export function Editor({
  plan,
  change,
  add,
  save,
  free,
  replace,
  confirm,
}: {
  free: boolean;
  replace?: (index: number) => void;
  confirm?: string;
  plan: Template;
  change: (t: Template) => void;
  add: () => void;
  save: () => void;
}) {
  const { entries } = plan;
  function move(i: number, delta: number) {
    const items = entries.slice();
    items.splice(i + delta, 0, ...items.splice(i, 1));
    change({ ...plan, entries: items });
  }
  return (
    <>
      <Field
        label={free ? 'Nome do treino' : 'Nome da ficha'}
        maxLength={80}
        value={plan.name}
        onChangeText={(name) => change({ ...plan, name })}
      />
      <Body>
        Escolha os exercícios e registre os métodos definidos por você ou pelo profissional que
        acompanha seu treino.
      </Body>
      {entries.map((e, i) => {
        const update = (patch: Partial<Entry>) =>
          change({
            ...plan,
            entries: entries.map((item, index) => (index === i ? { ...item, ...patch } : item)),
          });
        return (
          <Expand
            key={e.exercise.id}
            name={e.exercise.name}
            detail={e.method}
            initial={i === entries.length - 1}
          >
            <Choices values={methods} value={e.method} pick={(method) => update({ method })} />
            <Field
              label={
                e.method === 'Personalizado'
                  ? 'Nome e etapas do método'
                  : e.method === 'Bi-set'
                    ? 'Exercício associado e etapas'
                    : 'Etapas ou observações'
              }
              maxLength={400}
              value={e.protocol}
              multiline
              onChangeText={(protocol) => update({ protocol })}
            />
            <View style={{ gap: 12 }}>
              <Field
                label="Séries mínimas (opcional)"
                keyboardType="number-pad"
                maxLength={2}
                value={e.minimum ?? ''}
                onChangeText={(v) => update({ minimum: v.replace(/\D/g, '') })}
              />
              <Field
                label="Séries planejadas (opcional)"
                keyboardType="number-pad"
                maxLength={2}
                value={e.sets}
                onChangeText={(sets) => update({ sets: sets.replace(/\D/g, '') })}
              />
              {!validTargets(e) && (
                <Body>Use valores acima de zero. O mínimo não pode superar o planejado.</Body>
              )}
              <Field
                label="Repetições planejadas (opcional)"
                maxLength={40}
                value={e.plannedReps ?? ''}
                onChangeText={(plannedReps) => update({ plannedReps })}
              />
              <Field
                label="Descanso em segundos (opcional)"
                keyboardType="number-pad"
                maxLength={4}
                placeholder="60 · use 0 para desativar"
                value={e.rest}
                onChangeText={(rest) => update({ rest: rest.replace(/\D/g, '') })}
              />
            </View>
            <Actions>
              {replace && <Choice label="Substituir" onPress={() => replace(i)} />}
              <Choice disabled={!i} label="↑ Subir" onPress={() => move(i, -1)} />
              <Choice
                disabled={i === entries.length - 1}
                label="↓ Descer"
                onPress={() => move(i, 1)}
              />
              <Choice
                label="Remover"
                onPress={() => change({ ...plan, entries: entries.filter((x) => x !== e) })}
              />
            </Actions>
          </Expand>
        );
      })}
      <Button quiet label="+ Adicionar exercício" onPress={add} />
      <Button
        label={confirm ?? (free ? 'Visualizar treino livre' : 'Salvar ficha')}
        disabled={
          (free && !entries.length) ||
          !plan.name.trim() ||
          entries.some(
            (e) => (e.method === 'Personalizado' && !e.protocol.trim()) || !validTargets(e),
          )
        }
        onPress={save}
      />
    </>
  );
}
