import type { Exercise } from './model';
export const modalities = [
  'Pesos livres',
  'Máquinas',
  'Calistenia',
  'Isometria',
  'Funcional',
] as const;
export type Modality = (typeof modalities)[number];
export function modality(e: Exercise): Modality {
  if (e.modality) return e.modality;
  if (['Barra', 'Halteres'].includes(e.equipment)) return 'Pesos livres';
  if (['Máquina', 'Polia'].includes(e.equipment)) return 'Máquinas';
  return ['Banco', 'Peso corporal'].includes(e.equipment) ? 'Calistenia' : 'Funcional';
}
export const weighted = (e: Exercise) => ['Pesos livres', 'Máquinas'].includes(modality(e));
export const timed = (e: Exercise) =>
  modality(e) === 'Isometria' || (modality(e) === 'Funcional' && !!e.timed);
