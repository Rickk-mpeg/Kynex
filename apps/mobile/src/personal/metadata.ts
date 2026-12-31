import { catalog, isManualCatalogExercise } from '../strength/catalog.ts';
import type { Exercise } from '../strength/model';
import { groups, objectives } from './profile.ts';
import { musclesFor } from '../journey/muscles.ts';
const patterns: Record<string, string[]> = {
  'Empurrar na horizontal': ['chest_press', '73', '75', '76', 'Pushups', 'wall_push_up'],
  'Empurrar na vertical': ['press_machine', 'Dumbbell_Shoulder_Press', '197'],
  'Aproximar os braços': ['135'],
  Remada: ['row_machine', 'row_cable', '83', '84', 'One-Arm_Dumbbell_Row'],
  'Puxada vertical': ['assisted_pull', 'Wide-Grip_Lat_Pulldown'],
  'Flexão de cotovelo': ['biceps_cable', '91', '92', '95', '272'],
  'Extensão de cotovelo': ['triceps_overhead', 'Triceps_Pushdown'],
  'Elevação lateral': ['raise_cable', '348'],
  'Flexão de tronco': ['cable_crunch', '171', 'Reverse_Crunch'],
  Agachamento: ['Bodyweight_Squat', '257', 'Leg_Press'],
  Avanço: ['Dumbbell_Lunges'],
  'Extensão de joelho': ['Leg_Extensions'],
  'Flexão de joelho': ['cable_curl_leg', 'standing_curl', 'seated_curl', 'Lying_Leg_Curls'],
  'Extensão de quadril': ['bridge', 'Glute_Kickback', 'Barbell_Deadlift'],
  'Flexão plantar': ['calf_seated', 'Standing_Calf_Raises', 'Calf_Raises_-_With_Bands', 'floor_calf_raise'],
  'Estabilização do tronco': ['side_plank', 'forearm_plank'],
  'Abdução de quadril': ['side_lying_abduction'],
  'Adução de quadril': ['side_lying_adduction'],
  'Elevação de ombros': ['dumbbell_shrug'],
  'Flexão de punho': ['dumbbell_wrist_curl'],
  'Estabilização em quatro apoios': ['bird_dog'],
  'Abdução horizontal do ombro': ['band_pull_apart'],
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
            'seated_curl',
            'standing_curl',
            'cable_curl_leg',
            'raise_cable',
            'triceps_overhead',
            'biceps_cable',
            'calf_seated',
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
            'floor_calf_raise',
            'side_lying_abduction',
            'side_lying_adduction',
            'dumbbell_shrug',
            'dumbbell_wrist_curl',
            'band_pull_apart',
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
    verified: !!pattern && groups.includes(group) && !isManualCatalogExercise(e.id),
    variations: pattern
      ? patterns[pattern]!.filter((id) => id !== e.id && catalog.some((x) => x.id === id))
      : [],
  };
}
