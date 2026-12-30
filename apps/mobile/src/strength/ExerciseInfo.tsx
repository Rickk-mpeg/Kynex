import { Image } from 'expo-image';
import { useState } from 'react';
import media from './media.json';
import { Body, Button } from '../ui/kit';
import { catalog } from './catalog';
import { metadata } from '../personal/metadata';
import { musclesFor, regions } from '../journey/muscles';
import { Figure } from '../journey/Figure';
import { View } from 'react-native';
import { modality } from './modality';
import type { Exercise } from './model';
function Illustration({ exercise }: { exercise: Exercise }) {
  const id = exercise.id;
  const [play, setPlay] = useState(false);
  const uri = (media as Record<string, string>)[id];
  if (!uri) {
    const muscle = musclesFor(exercise)?.primary;
    if (!muscle) return <Body>Sem demonstração licenciada disponível.</Body>;
    const colors = Object.fromEntries(regions.map((region) => [region, region === muscle ? '#9955FA' : '#88819E'])) as Record<typeof muscle, string>;
    return <>
      <View accessibilityLabel={'Mapa anatômico · ' + muscle} accessible>
        <Figure shape="neutral" back={['Dorsais', 'Trapézio', 'Lombar', 'Tríceps', 'Glúteos', 'Posteriores', 'Panturrilhas'].includes(muscle)} focus={muscle} colors={colors} select={() => {}} />
      </View>
      <Body>Mapa anatômico KYNEX · região principal. Demonstração do movimento ainda indisponível.</Body>
    </>;
  }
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

const mistakes = {
  'Pesos livres': 'Evite usar impulso ou perder o controle na descida.',
  Máquinas: 'Confira a posição do banco e o ajuste dos apoios antes de começar.',
  Calistenia: 'Evite perder o alinhamento do tronco durante o movimento.',
  Isometria: 'Evite prender a respiração ou prolongar a posição com desconforto.',
  Funcional: 'Evite acelerar a sequência se perder estabilidade.',
};
export function ExerciseInfo({ exercise: e }: { exercise: Exercise }) {
  const m = metadata(e),
    regions = musclesFor(e),
    mode = modality(e);
  const variations = catalog.filter((other) => m.variations.includes(other.id));
  return (
    <>
      <Illustration exercise={e} />
      <Body strong>
        {mode} · {m.gear.join(' + ')}
      </Body>
      {!!e.instructions && <Body>{e.instructions}</Body>}
      <Body>Principal · {regions?.primary ?? e.muscle}</Body>
      {!!regions?.secondary.length && <Body>Secundários · {regions.secondary.join(', ')}</Body>}
      {!!variations.length && <Body>Variações · {variations.map((v) => v.name).join(', ')}</Body>}
      <Body>{mistakes[mode]} Em caso de dor, interrompa o exercício.</Body>
    </>
  );
}
