import { normalize } from '../normalize.ts';
import type { Exercise } from '../strength/model';
export const regions = [
  'Peitoral',
  'Trapézio',
  'Dorsais',
  'Lombar',
  'Deltoides',
  'Bíceps',
  'Tríceps',
  'Antebraços',
  'Abdômen',
  'Oblíquos',
  'Quadríceps',
  'Posteriores',
  'Glúteos',
  'Panturrilhas',
  'Adutores',
  'Abdutores',
] as const;
export type Region = (typeof regions)[number];
export type Muscles = { primary: Region; secondary: Region[] };
export const anatomy: Record<string, Muscles> = {};
function assign(ids: string[], primary: Region, ...secondary: Region[]) {
  for (const id of ids) anatomy[id] = { primary, secondary };
}
assign(['73', '75', 'Pushups'], 'Peitoral', 'Tríceps', 'Deltoides');
assign(['76', '197'], 'Tríceps', 'Peitoral', 'Deltoides');
assign(['83', '84', 'One-Arm_Dumbbell_Row'], 'Dorsais', 'Trapézio', 'Bíceps', 'Deltoides');
assign(['91', '92', '95', '272'], 'Bíceps', 'Antebraços');
assign(['135'], 'Peitoral', 'Deltoides');
assign(['171', 'Reverse_Crunch'], 'Abdômen', 'Oblíquos');
assign(['257', 'Bodyweight_Squat', 'Leg_Press'], 'Quadríceps', 'Glúteos', 'Adutores');
assign(['348'], 'Deltoides', 'Trapézio');
assign(['Leg_Extensions'], 'Quadríceps');
assign(['Lying_Leg_Curls'], 'Posteriores');
assign(['Barbell_Deadlift'], 'Posteriores', 'Lombar', 'Glúteos', 'Trapézio', 'Antebraços');
assign(['Dumbbell_Lunges'], 'Glúteos', 'Quadríceps', 'Abdutores');
assign(['Glute_Kickback'], 'Glúteos', 'Posteriores');
assign(['Dumbbell_Shoulder_Press'], 'Deltoides', 'Tríceps');
assign(['Wide-Grip_Lat_Pulldown'], 'Dorsais', 'Bíceps');
assign(['Triceps_Pushdown'], 'Tríceps');
assign(['Standing_Calf_Raises', 'Calf_Raises_-_With_Bands'], 'Panturrilhas');
assign(['seated_curl'], 'Posteriores');
assign(['standing_curl'], 'Posteriores');
assign(['cable_curl_leg'], 'Posteriores');
assign(['bridge'], 'Glúteos', 'Posteriores');
assign(['row_cable'], 'Dorsais', 'Bíceps', 'Trapézio');
assign(['row_machine'], 'Dorsais', 'Bíceps', 'Deltoides');
assign(['assisted_pull'], 'Dorsais', 'Bíceps');
assign(['chest_press'], 'Peitoral', 'Tríceps', 'Deltoides');
assign(['press_machine'], 'Deltoides', 'Tríceps');
assign(['raise_cable'], 'Deltoides', 'Trapézio');
assign(['triceps_overhead'], 'Tríceps');
assign(['biceps_cable'], 'Bíceps', 'Antebraços');
assign(['calf_seated'], 'Panturrilhas');
assign(['cable_crunch'], 'Abdômen', 'Oblíquos');
const aliases = new Map<string, Region>(regions.map((r) => [normalize(r), r]));
aliases.set('costas', 'Dorsais');
aliases.set('peito', 'Peitoral');
aliases.set('ombros', 'Deltoides');
aliases.set('panturrilha', 'Panturrilhas');
aliases.set('posterior de coxa', 'Posteriores');
export function musclesFor(e: Exercise): Muscles | undefined {
  if (e.muscles) return e.muscles;
  if (Object.hasOwn(anatomy, e.id)) return anatomy[e.id];
  const primary = aliases.get(normalize(e.muscle));
  return primary ? { primary, secondary: [] } : undefined;
}
