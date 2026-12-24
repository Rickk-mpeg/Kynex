import { Body } from '../ui/kit';
import { catalog } from './catalog';
import { metadata } from '../personal/metadata';
import { musclesFor } from '../journey/muscles';
import { modality } from './modality';
import type { Exercise } from './model';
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
