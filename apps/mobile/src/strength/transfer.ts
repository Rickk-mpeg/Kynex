import { catalog } from './catalog.ts';
import { musclesFor, regions, type Region } from '../journey/muscles.ts';
import { modalities, modality, type Modality } from './modality.ts';
import { methods, validTargets, validTemplate, type Entry, type Exercise, type Template } from './model.ts';

const format = 'kynex-ficha';
export const transferLimit = 64000;
const maxEntries = 60;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Ficha inválida');
  return value as Record<string, unknown>;
}
function strict(value: Record<string, unknown>, keys: string[]) {
  if (Object.keys(value).some((key) => !keys.includes(key))) throw Error('Campos incompatíveis');
}
function string(value: unknown, limit: number, pattern?: RegExp): string {
  if (typeof value !== 'string' || value.length > limit || (pattern && !pattern.test(value)))
    throw Error('Valor inválido na ficha');
  return value;
}
const positive = /^(?:[1-9]\d?)?$/;
const seconds = /^(?:[1-9]\d{0,4})?$/;
const reps = /^(?:[1-9]\d{0,4}(?:\s*(?:-|–|—|a|até)\s*[1-9]\d{0,4})?)?$/;
const rest = /^\d{0,4}$/;

function encode(t: Template, privateCopy = false) {
  const entries = t.entries.map((e, index) => {
    const personal = privateCopy && !catalog.some(x => x.id === e.exercise.id);
    const muscle = musclesFor(e.exercise);
    return {
    exerciseId: personal ? 'local-' + index : e.exercise.id,
    ...(personal ? { customExercise: {
      name: e.exercise.name,
      muscle: muscle?.primary ?? e.exercise.muscle,
      secondary: muscle?.secondary ?? [],
      equipment: e.exercise.equipment,
      instructions: e.exercise.instructions,
      modality: modality(e.exercise),
      timed: !!e.exercise.timed,
    }} : {}),
    method: e.method,
    sets: e.sets,
    minimum: e.minimum ?? '',
    plannedReps: e.plannedReps ?? '',
    plannedSeconds: e.plannedSeconds ?? '',
    rest: e.rest,
    ...(privateCopy ? {protocol: e.protocol} : {}),
  }; });
  return JSON.stringify({ format: privateCopy ? 'kynex-ficha-local' : format, version: 1, name: t.name, entries });
}

function decode(raw: string, id: string, custom: Exercise[], privateCopy: boolean): Template {
  if (raw.length > transferLimit || !id) throw Error('Ficha excede o tamanho permitido');
  const value = record(JSON.parse(raw));
  strict(value, ['format', 'version', 'name', 'entries']);
  if (value.format !== (privateCopy ? 'kynex-ficha-local' : format) || value.version !== 1 ||
    !Array.isArray(value.entries) || !value.entries.length || value.entries.length > maxEntries)
    throw Error('Formato ou versão incompatível');
  const name = string(value.name, 80).trim();
  const sourceIds = new Set<string>();
  const entries: Entry[] = value.entries.map((input, index) => {
    const e = record(input);
    strict(e, ['exerciseId', 'method', 'sets', 'minimum', 'plannedReps', 'plannedSeconds', 'rest', ...(privateCopy ? ['protocol', 'customExercise'] : [])]);
    const exerciseId = string(e.exerciseId, 100);
    if (sourceIds.has(exerciseId)) throw Error('Exercícios repetidos');
    sourceIds.add(exerciseId);
    let exercise = [...catalog, ...custom].find((x) => x.id === exerciseId);
    if (privateCopy && e.customExercise !== undefined) {
      if (exerciseId !== 'local-' + index) throw Error('Referência personalizada inválida');
      const data = record(e.customExercise);
      strict(data, ['name', 'muscle', 'secondary', 'equipment', 'instructions', 'modality', 'timed']);
      const name = string(data.name, 80).trim();
      const equipment = string(data.equipment, 48).trim();
      const muscle = string(data.muscle, 40) as Region;
      const mode = string(data.modality, 40) as Modality;
      if (!name || !equipment || !regions.includes(muscle) || !modalities.includes(mode) ||
        typeof data.timed !== 'boolean' || !Array.isArray(data.secondary) ||
        !data.secondary.every(r => regions.includes(r) && r !== muscle) ||
        new Set(data.secondary).size !== data.secondary.length)
        throw Error('Exercício personalizado incompatível');
      exercise = {
        id: 'custom:' + id + ':' + index,
        name,
        muscle,
        muscles: {primary: muscle, secondary: data.secondary},
        equipment,
        instructions: string(data.instructions, 1000),
        modality: mode,
        timed: data.timed,
      };
    }
    if (!exercise) throw Error('Exercício não encontrado no catálogo desta conta');
    const method = string(e.method, 40);
    if (!methods.some((m) => m === method) || (!privateCopy && method === 'Personalizado'))
      throw Error('Método incompatível');
    const entry = {
      exercise,
      method,
      protocol: privateCopy ? string(e.protocol, 400) : '',
      sets: string(e.sets, 2, positive),
      minimum: string(e.minimum, 2, positive),
      plannedReps: string(e.plannedReps, 40, privateCopy ? undefined : reps),
      plannedSeconds: string(e.plannedSeconds, 5, seconds),
      rest: string(e.rest, 4, rest),
    };
    if (!validTargets(entry)) throw Error('Valores incompatíveis');
    return entry;
  });
  const template = {id, name, entries, revision: 0, archived: false};
  if (!validTemplate(template)) throw Error('Ficha inválida ou exercícios repetidos');
  return template;
}

/** Public copy has catalog IDs and user-entered structured targets only. */
export function exportSharedTemplate(t: Template): string {
  const raw = encode(t);
  decode(raw, 'validate', [], false);
  return raw;
}
export const importSharedTemplate = (raw: string, id: string): Template => decode(raw, id, [], false);

/** Private file may carry method notes and portable exercise descriptions. */
export function exportLocalTemplate(t: Template, custom: Exercise[]): string {
  if (!validTemplate(t)) throw Error('Ficha inválida');
  const raw = encode(t, true);
  decode(raw, 'validate', custom, true);
  return raw;
}
export function importLocalTemplate(raw: string, id: string, custom: Exercise[]): Template {
  // Public transfers can be imported locally too, with the same strict validation.
  const value = raw.length <= transferLimit && record(JSON.parse(raw));
  return value && value.format === format ? importSharedTemplate(raw, id) : decode(raw, id, custom, true);
}
