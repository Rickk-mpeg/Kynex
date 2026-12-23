import { useState } from 'react';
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

export function Library({
  custom,
  save,
  select,
}: {
  custom: Exercise[];
  save: (e: Exercise) => boolean;
  select?: (e: Exercise) => void;
}) {
  const [query, search] = useState('');
  const [muscle, setMuscle] = useState('Todos os músculos');
  const [equipment, setEquipment] = useState('Todos os equipamentos');
  const [register, setRegister] = useState(false);
  const all = [...custom, ...catalog];
  const filters = (key: 'muscle' | 'equipment') => [...new Set(all.map((e) => e[key]))].sort();
  const filtered = all.filter(
    (e) =>
      (muscle === 'Todos os músculos' || muscle === e.muscle) &&
      (equipment === 'Todos os equipamentos' || equipment === e.equipment) &&
      normalize(e.name).includes(normalize(query)),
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
      <Choices
        values={['Todos os músculos', ...filters('muscle')]}
        value={muscle}
        pick={setMuscle}
      />
      <Choices
        values={['Todos os equipamentos', ...filters('equipment')]}
        value={equipment}
        pick={setEquipment}
      />
      <Button quiet label="+ Exercício personalizado" onPress={() => setRegister(true)} />
      {!filtered.length && <Body>Nenhum exercício encontrado.</Body>}
      {filtered.map((e) => {
        const alternatives = all.filter(
          (other) => other.id !== e.id && normalize(other.muscle) === normalize(e.muscle),
        );
        return (
          <Expand key={e.id} name={e.name} detail={e.muscle + ' · ' + e.equipment}>
            {select && <Button label="Adicionar à ficha" onPress={() => select(e)} />}
            <Illustration id={e.id} />
            {!!e.instructions && <Body>{e.instructions}</Body>}
            {!!alternatives.length && (
              <Body>
                Alternativas para o mesmo grupo muscular ·{' '}
                {alternatives.map((a) => a.name).join(', ')}
              </Body>
            )}
            <Body>
              {custom.includes(e)
                ? 'Exercício pessoal'
                : /^\d+$/.test(e.id)
                  ? 'Fonte · wger'
                  : 'Fonte · Free Exercise DB'}
            </Body>
          </Expand>
        );
      })}
    </>
  );
}
