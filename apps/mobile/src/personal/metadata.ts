import { catalog } from '../strength/catalog.ts';
import type { Exercise } from '../strength/model';
import { groups, objectives } from './profile.ts';
import { musclesFor } from '../journey/muscles.ts';
const patterns: Record<string, string[]> = {
  'Empurrar na horizontal': ['73', '75', '76', 'Pushups'],
  'Empurrar na vertical': ['Dumbbell_Shoulder_Press', '197'],
  'Aproximar os braços': ['135'],
  Remada: ['83', '84', 'One-Arm_Dumbbell_Row'],
  'Puxada vertical': ['Wide-Grip_Lat_Pulldown'],
  'Flexão de cotovelo': ['91', '92', '95', '272'],
  'Extensão de cotovelo': ['Triceps_Pushdown'],
  'Elevação lateral': ['348'],
  'Flexão de tronco': ['171', 'Reverse_Crunch'],
  Agachamento: ['Bodyweight_Squat', '257', 'Leg_Press'],
  Avanço: ['Dumbbell_Lunges'],
  'Extensão de joelho': ['Leg_Extensions'],
  'Flexão de joelho': ['Lying_Leg_Curls'],
  'Extensão de quadril': ['Glute_Kickback', 'Barbell_Deadlift'],
  'Flexão plantar': ['Standing_Calf_Raises', 'Calf_Raises_-_With_Bands'],
};
export const movements = Object.keys(patterns);
export const categories = ['Multiarticular', 'Isolado', 'Core'];
const mapping: Record<string, string> = {
  Peitoral: 'Peito',
  Trapézio: 'Costas',
  Dorsais: 'Costas',
  Lombar: 'Costas',
  Deltoides: 'Ombros',
  Abdômen: 'Core',
  Oblíquos: 'Core',
};
export function metadata(e: Exercise) {
  const primary = musclesFor(e)?.primary ?? e.muscle;
  const group = mapping[primary] ?? primary;
  const pattern = movements.find((m) => patterns[m]!.includes(e.id));
  const difficulty = ['257', 'Barbell_Deadlift'].includes(e.id)
    ? 2
    : ['83', '84', '197', '73', '76', 'Dumbbell_Lunges'].includes(e.id)
      ? 1
      : 0;
  const category =
    group === 'Core'
      ? 'Core'
      : [
            '135',
            '348',
            'Glute_Kickback',
            'Leg_Extensions',
            'Lying_Leg_Curls',
            'Triceps_Pushdown',
            '91',
            '92',
            '95',
            '272',
            'Standing_Calf_Raises',
            'Calf_Raises_-_With_Bands',
          ].includes(e.id)
        ? 'Isolado'
        : 'Multiarticular';
  const gear = [
    e.equipment,
    ...(['73', '75', '76', 'One-Arm_Dumbbell_Row'].includes(e.id) ? ['Banco'] : []),
  ];
  const goals = objectives.filter((o) => o !== 'Força' || category === 'Multiarticular');
  return {
    pattern,
    group,
    category,
    gear,
    difficulty,
    goals,
    verified: !!pattern && groups.includes(group),
    variations: pattern
      ? patterns[pattern]!.filter((id) => id !== e.id && catalog.some((x) => x.id === id))
      : [],
  };
}
