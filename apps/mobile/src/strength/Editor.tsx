import { ExerciseInfo } from './ExerciseInfo';
import { modality, timed } from './modality';
import { View } from 'react-native';
import { Body, Button, Field } from '../ui/kit';
import { validTemplate, validTargets, methods, type Entry, type Template } from './model';
import { Expand, Actions, Choices, Choice } from './parts';

export function Counter({
  label,
  value,
  change,
  min = 1,
  max = 99,
  step = 1,
  placeholder,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}) {
  const current = value === '' ? (min === 0 ? 60 : min) : Number(value);
  return (
    <View style={{ gap: 6 }}>
      <Field
        label={label}
        placeholder={placeholder}
        value={value}
        keyboardType="number-pad"
        maxLength={String(max).length}
        onChangeText={(v) => {
          if (/^\d*$/.test(v) && +v <= max) change(v);
        }}
      />
      <Actions>
        {([-1, 1] as const).map((dir) => (
          <Choice
            key={dir}
            label={(dir < 0 ? '−' : '+') + ' ' + step}
            accessibleName={(dir < 0 ? 'Diminuir ' : 'Aumentar ') + label}
            disabled={!!value && (dir < 0 ? current <= min : current >= max)}
            onPress={() =>
              change(
                String(
                  Math.max(min, Math.min(max, !value && min > 0 ? min : current + dir * step)),
                ),
              )
            }
          />
        ))}
      </Actions>
    </View>
  );
}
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
            exerciseId={e.exercise.id}
            name={e.exercise.name}
            detail={e.method}
            initial={i === entries.length - 1}
          >
            <ExerciseInfo exercise={e.exercise} />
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
              <Counter
                label="Séries mínimas (opcional)"
                value={e.minimum ?? ''}
                change={(minimum) => update({ minimum })}
              />
              <Counter
                label="Séries planejadas (opcional)"
                value={e.sets}
                change={(sets) => update({ sets })}
              />
              {!validTargets(e) && (
                <Body>
                  Use valores positivos e faixas em ordem crescente. O mínimo não pode superar o
                  planejado.
                </Body>
              )}
              {modality(e.exercise) === 'Pesos livres' && (
                <>
                  <Choices
                    values={['3 séries', '4 séries']}
                    value={e.sets + ' séries'}
                    pick={(v) => update({ sets: v[0]! })}
                  />
                  <Choices
                    values={['6–8', '8–10', '10–12']}
                    value={e.plannedReps ?? ''}
                    pick={(plannedReps) => update({ plannedReps })}
                  />
                </>
              )}
              {timed(e.exercise) ? (
                <Counter
                  label="Duração por série (s)"
                  max={99999}
                  value={e.plannedSeconds ?? ''}
                  change={(plannedSeconds) => update({ plannedSeconds })}
                />
              ) : (
                <>
                  <Field
                    label="Repetições planejadas (opcional)"
                    maxLength={40}
                    value={e.plannedReps ?? ''}
                    onChangeText={(plannedReps) => update({ plannedReps })}
                  />
                  {(!e.plannedReps || /^\d{1,5}$/.test(e.plannedReps)) && (
                    <Actions>
                      {[-1, 1].map((step) => (
                        <Choice
                          key={step}
                          label={step < 0 ? '− 1 rep.' : '+ 1 rep.'}
                          disabled={
                            step < 0
                              ? Number(e.plannedReps || 0) <= 1
                              : Number(e.plannedReps) >= 99999
                          }
                          onPress={() =>
                            update({ plannedReps: String(Number(e.plannedReps || 0) + step) })
                          }
                        />
                      ))}
                    </Actions>
                  )}
                </>
              )}
              <Counter
                label="Descanso em segundos (opcional)"
                value={e.rest}
                min={0}
                max={9999}
                step={15}
                placeholder="60 · use 0 para desativar"
                change={(rest) => update({ rest })}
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
      {!entries.length && <Body>Adicione pelo menos um exercício antes de salvar sua ficha.</Body>}
      <Button quiet label="+ Adicionar exercício" onPress={add} />
      <Button
        label={confirm ?? (free ? 'Visualizar treino livre' : 'Salvar ficha')}
        disabled={!validTemplate(plan)}
        onPress={save}
      />
    </>
  );
}
