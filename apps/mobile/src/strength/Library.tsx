import { modality, modalities, type Modality } from './modality';
import { ExerciseInfo } from './ExerciseInfo';
import { musclesFor } from '../journey/muscles';
import { Figure } from '../journey/Figure';
import { profile } from '../personal/profile';
import { compatible } from '../personal/generator';
import { trainingDatabase, useSession } from '../features/session';
import { View, Pressable, Text } from 'react-native';
import { useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Field } from '../ui/kit';
import { catalog, normalize } from './catalog';
import { regions, type Region } from '../journey/muscles';
import { Choices, Expand, Actions, Choice } from './parts';
import type { Exercise } from './model';
import media from './media.json';

function Illustration({ id }: { id: string }) {
  const [play, setPlay] = useState(false);
  const uri = (media as Record<string, string>)[id];
  if (!uri) return null;
  return (
    <>
      <Image
        key={String(play)}
        source={{ uri }}
        autoplay={play}
        contentFit="contain"
        style={{ height: 192, backgroundColor: 'white', borderRadius: 12 }}
      />
      <Button
        quiet
        label={play ? 'Mostrar imagem' : 'Reproduzir GIF'}
        onPress={() => setPlay(!play)}
      />
      <Body>Everkinetic · wger #{id} · CC BY-SA 3.0 · Quadros reunidos em GIF</Body>
    </>
  );
}

function Register({ save, cancel }: { save: (e: Exercise) => boolean; cancel: () => void }) {
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<Region>();
  const [secondary, changeSecondary] = useState<Region[]>([]);
  const [equipment, setEquipment] = useState('');
  const [mode, choose] = useState<Modality>();
  const [byTime, toggle] = useState(false);
  const [instructions, setInstructions] = useState('');
  return (
    <Card>
      <Field label="Exercício" value={name} onChangeText={setName} maxLength={80} />
      <Body strong>Músculo principal</Body>
      <Choices
        values={regions}
        value={muscle ?? ''}
        pick={(m) => {
          setMuscle(m as Region);
          changeSecondary(secondary.filter((r) => r !== m));
        }}
      />
      {muscle && (
        <Expand name="Músculos secundários" detail={secondary.join(', ') || 'Opcional'}>
          <Actions>
            {regions
              .filter((r) => r !== muscle)
              .map((r) => (
                <Choice
                  key={r}
                  selected={secondary.includes(r)}
                  label={r}
                  onPress={() =>
                    changeSecondary((old) =>
                      old.includes(r) ? old.filter((item) => item !== r) : [...old, r],
                    )
                  }
                />
              ))}
          </Actions>
        </Expand>
      )}
      <Body strong>Modalidade</Body>
      <Actions>
        {modalities.map((v) => (
          <Choice key={v} label={v} selected={mode === v} onPress={() => choose(v)} />
        ))}
      </Actions>
      {mode === 'Funcional' && (
        <Choice label="Registrar por tempo" selected={byTime} onPress={() => toggle(!byTime)} />
      )}
      <Field label="Equipamento" value={equipment} onChangeText={setEquipment} maxLength={48} />
      <Field
        label="Instruções opcionais"
        value={instructions}
        onChangeText={setInstructions}
        multiline
        maxLength={1000}
      />
      <Button
        disabled={!name.trim() || !muscle || !equipment.trim()}
        label="Salvar exercício"
        onPress={() =>
          save({
            id: randomUUID(),
            modality: mode,
            timed: byTime,
            name: name.trim(),
            muscle: muscle!,
            muscles: { primary: muscle!, secondary },
            equipment: equipment.trim(),
            instructions: instructions.trim(),
          })
        }
      />
      <Button quiet label="Cancelar" onPress={cancel} />
    </Card>
  );
}

function Alternatives({ exercise, all }: { exercise: Exercise; all: Exercise[] }) {
  const group = normalize(exercise.muscle);
  const names = all
    .filter((other) => other.id !== exercise.id && normalize(other.muscle) === group)
    .map((other) => other.name);
  return names.length ? (
    <Body>Alternativas para o mesmo grupo muscular · {names.join(', ')}</Body>
  ) : null;
}

export function Library({
  custom,
  save,
  select,
  registerActivity,
}: {
  registerActivity?: (e: Exercise) => void;
  custom: Exercise[];
  save: (e: Exercise) => boolean;
  select?: (e: Exercise) => void;
}) {
  const [query, search] = useState('');
  const account = useSession().account,
    body = account?.body;
  const preferences = useMemo(
    () => (account ? profile(trainingDatabase(), account.id).read() : undefined),
    [account],
  );
  const [region, regionPick] = useState<Region>();
  const [muscle, setMuscle] = useState('Todos os músculos');
  const [equipment, setEquipment] = useState('Todos os equipamentos');
  const [register, setRegister] = useState(false);
  const { all, muscles, equipmentOptions, items } = useMemo(() => {
    const all = [...custom, ...catalog];
    const options = (key: 'muscle' | 'equipment') => [...new Set(all.map((e) => e[key]))].sort();
    return {
      all,
      muscles: ['Todos os músculos', ...options('muscle')],
      equipmentOptions: ['Todos os equipamentos', ...options('equipment')],
      items: all.map((exercise, i) => ({
        exercise,
        regions: musclesFor(exercise),
        personal: i < custom.length,
        name: normalize(exercise.name),
      })),
    };
  }, [custom]);
  const needle = normalize(query);
  const filtered = items.filter(
    ({ exercise: e, name, regions: r }) =>
      (!region || r?.primary === region || r?.secondary.includes(region)) &&
      (muscle === 'Todos os músculos' || muscle === e.muscle) &&
      (equipment === 'Todos os equipamentos' || equipment === e.equipment) &&
      name.includes(needle),
  );
  if (register)
    return (
      <Register
        cancel={() => setRegister(false)}
        save={(e) => {
          if (!save(e)) return false;
          setRegister(false);
          setMuscle('Todos os músculos');
          setEquipment('Todos os equipamentos');
          regionPick(undefined);
          search('');
          return true;
        }}
      />
    );
  return (
    <>
      <Field
        label="Buscar exercício"
        value={query}
        onChangeText={search}
        placeholder="Ex.: remada"
      />
      <Expand
        name="Mapa muscular"
        detail={region ?? 'Toque em uma região para filtrar'}
        initial={!select}
      >
        <View style={{ flexDirection: 'row' }}>
          {[false, true].map((back) => (
            <View key={String(back)} style={{ flex: 1 }}>
              <Figure
                shape={body}
                back={back}
                focus={region ?? 'Peitoral'}
                colors={
                  Object.fromEntries(
                    regions.map((r) => [r, r === region ? '#9955FA' : '#88819E']),
                  ) as Record<Region, string>
                }
                select={(r) => {
                  setMuscle('Todos os músculos');
                  regionPick(r);
                }}
              />
            </View>
          ))}
        </View>
        <Choices
          values={['Todas', ...regions]}
          value={region ?? 'Todas'}
          pick={(r) => {
            setMuscle('Todos os músculos');
            regionPick(r === 'Todas' ? undefined : (r as Region));
          }}
        />
      </Expand>
      {region ? (
        <Button quiet label={'Limpar região · ' + region} onPress={() => regionPick(undefined)} />
      ) : (
        <Expand name="Filtrar por grupo" detail={muscle}>
          <Choices values={muscles} value={muscle} pick={setMuscle} />
        </Expand>
      )}
      <Choices values={equipmentOptions} value={equipment} pick={setEquipment} />
      <Button quiet label="+ Exercício personalizado" onPress={() => setRegister(true)} />
      {!filtered.length && <Body>Nenhum exercício encontrado.</Body>}
      {filtered.map(({ exercise: e, personal }) => (
        <Expand
          action={
            select && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Adicionar ' + e.name}
                onPress={() => select(e)}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  backgroundColor: '#6938CD',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: 'white', fontSize: 26 }}>+</Text>
              </Pressable>
            )
          }
          key={e.id}
          name={e.name}
          detail={e.muscle + ' · ' + e.equipment + ' · ' + modality(e)}
        >
          {select && <Button label="Adicionar à ficha" onPress={() => select(e)} />}
          {preferences && compatible(e, preferences) && (
            <Body strong>Compatível com seu perfil de treino</Body>
          )}
          <Illustration id={e.id} />
          <ExerciseInfo exercise={e} />
          {registerActivity && (
            <Button label="Registrar exercício avulso" onPress={() => registerActivity(e)} />
          )}
          <Alternatives exercise={e} all={all} />
          <Body>
            {personal
              ? 'Exercício pessoal'
              : /^\d+$/.test(e.id)
                ? 'Fonte · wger'
                : 'Fonte · Free Exercise DB'}
          </Body>
        </Expand>
      ))}
    </>
  );
}
