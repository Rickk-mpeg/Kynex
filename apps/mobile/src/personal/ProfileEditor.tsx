import { modalities } from '../strength/modality';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Body, Button, Card, Field, Title } from '../ui/kit';
import { Actions, Choice, Expand } from '../strength/parts';
import type { Exercise } from '../strength/model';
import {
  validate,
  blankProfile,
  choosePrimary,
  objectives,
  levels,
  weekdays,
  groups,
  equipment,
  type Preferences,
} from './profile';
import { categories, movements } from './metadata';

function Select({
  title,
  options,
  values,
  pick,
  multi = false,
}: {
  title: string;
  options: string[];
  values: string[];
  pick: (next: string[]) => void;
  multi?: boolean;
}) {
  return (
    <View style={{ gap: 10 }}>
      <Body strong>{title}</Body>
      <Actions>
        {options.map((v) => (
          <Choice
            key={v}
            label={v}
            selected={values.includes(v)}
            onPress={() => pick(multi ? toggle(values, v) : [v])}
          />
        ))}
      </Actions>
    </View>
  );
}
const toggle = (a: string[], v: string) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
export function ProfileEditor({
  initial,
  save,
  library,
}: {
  initial: Preferences;
  save: (p: Preferences) => void;
  library: Exercise[];
}) {
  const [p, set] = useState(initial);
  const patch = (next: Partial<Preferences>) => set({ ...p, ...next });
  return (
    <>
      <Title>Perfil de treino</Title>
      <Body>
        Informe objetivo principal, experiência, dias, duração e equipamentos. Os outros campos são
        opcionais. Rascunhos ficam neste aparelho.
      </Body>
      <Card>
        <Select
          title="Objetivo principal"
          options={objectives}
          values={[p.primary]}
          pick={([v]) => set(choosePrimary(p, v!))}
        />
        <Select
          title="Objetivos secundários"
          options={objectives.filter((v) => v !== p.primary)}
          values={p.secondary}
          multi
          pick={(secondary) => patch({ secondary })}
        />
        <Body>
          Ao promover um objetivo secundário, o principal anterior passa para os secundários.
        </Body>
        <Select
          title="Experiência"
          options={levels}
          values={[p.level]}
          pick={([level]) => patch({ level })}
        />
      </Card>
      <Card>
        <Select
          title={'Disponibilidade · ' + p.days.length + ' dia(s) por semana'}
          options={weekdays}
          values={p.days}
          multi
          pick={(days) => patch({ days })}
        />
        <Select
          title="Minutos por sessão"
          options={['30', '45', '60', '90']}
          values={[String(p.minutes)]}
          pick={([v]) => patch({ minutes: Number(v) })}
        />
        <Field
          label="Duração personalizada (min)"
          value={p.minutes ? String(p.minutes) : ''}
          maxLength={3}
          keyboardType="number-pad"
          onChangeText={(v) => patch({ minutes: Number(v.replace(/\D/g, '')) })}
        />
      </Card>
      <Card>
        <Select
          title="Prioridades"
          options={groups}
          values={p.priorities}
          multi
          pick={(priorities) => patch({ priorities })}
        />
        <Choice label="Corpo inteiro" selected={p.full} onPress={() => patch({ full: !p.full })} />
        <Select
          title="Equipamentos disponíveis"
          options={equipment}
          values={p.gear}
          multi
          pick={(gear) => patch({ gear })}
        />
        <Select
          title="Modalidades permitidas · vazio permite todas"
          options={[...modalities]}
          values={p.modalities ?? []}
          multi
          pick={(modalities) => patch({ modalities })}
        />
        <Select
          title="Categorias preferidas"
          options={categories}
          values={p.categories}
          multi
          pick={(categories) => patch({ categories })}
        />
      </Card>
      <Expand
        name="Preferências de exercícios"
        detail={p.favorites.length + ' favoritos · ' + p.avoid.length + ' a evitar'}
      >
        {library.map((e) => (
          <View key={e.id} style={{ gap: 6 }}>
            <Body strong>{e.name}</Body>
            <Actions>
              <Choice
                label="Favorito"
                selected={p.favorites.includes(e.id)}
                onPress={() =>
                  patch({
                    favorites: toggle(p.favorites, e.id),
                    avoid: p.avoid.filter((id) => id !== e.id),
                    reviewed: p.avoid.includes(e.id) ? false : p.reviewed,
                  })
                }
              />
              <Choice
                label="Evitar"
                selected={p.avoid.includes(e.id)}
                onPress={() =>
                  patch({
                    avoid: toggle(p.avoid, e.id),
                    reviewed: false,
                    favorites: p.favorites.filter((id) => id !== e.id),
                  })
                }
              />
            </Actions>
          </View>
        ))}
      </Expand>
      <Card>
        <Select
          title="Movimentos a evitar"
          options={movements}
          values={p.blocked}
          multi
          pick={(blocked) => patch({ blocked, reviewed: false })}
        />
        <Field
          label="Limitações ou orientações profissionais"
          value={p.notes}
          maxLength={500}
          multiline
          onChangeText={(notes) => patch({ notes, reviewed: false })}
        />
        <Body>
          Esta nota é privada e não é interpretada pelo aplicativo. Marque os movimentos e
          exercícios a evitar com orientação profissional. Em caso de dor, interrompa a atividade.
        </Body>
        {!!p.notes.trim() && (
          <Choice
            label="Revisei as exclusões com um profissional"
            selected={p.reviewed}
            onPress={() => patch({ reviewed: !p.reviewed })}
          />
        )}
      </Card>
      {!!validate(p) && <Body>{validate(p)}</Body>}
      <Button
        label={validate(p) ? 'Salvar rascunho' : 'Salvar perfil de treino'}
        onPress={() => save(p)}
      />
      <Button
        quiet
        label="Redefinir preferências"
        onPress={() =>
          Alert.alert(
            'Limpar preferências do Personal?',
            'Objetivos, disponibilidade, favoritos e restrições serão limpos neste formulário. Os planos, o histórico e a Agenda serão mantidos. Salve para confirmar a mudança.',
            [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Limpar formulário',
                style: 'destructive',
                onPress: () => set(blankProfile()),
              },
            ],
          )
        }
      />
    </>
  );
}
