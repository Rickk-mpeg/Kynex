import { modality } from '../strength/modality.ts';
import { catalog } from '../strength/catalog.ts';
import type { Exercise, Workout, Entry, Template } from '../strength/model';
import { duration } from '../strength/restTimer.ts';
import { metadata } from './metadata.ts';
import {
  groups,
  objectives,
  levels,
  splits,
  validate,
  weekdays,
  type Preferences,
  type Plan,
} from './profile.ts';
const upper = groups.slice(0, 5),
  lower = groups.slice(5, 9);
export function splitFor(p: Preferences) {
  if (p.full || p.days.length <= 2 || (p.days.length === 3 && p.level === 'Iniciante'))
    return splits[0]!;
  if (p.days.length === 3 || (p.days.length >= 5 && p.level !== 'Iniciante')) return splits[2]!;
  return splits[1]!;
}
export function compatible(e: Exercise, p: Preferences) {
  return matchesProfile(e, p, metadata(e));
}
function matchesProfile(e: Exercise, p: Preferences, m: ReturnType<typeof metadata>) {
  return (
    m.verified &&
    (!p.modalities?.length || p.modalities.includes(modality(e))) &&
    m.difficulty <= levels.indexOf(p.level) &&
    !p.avoid.includes(e.id) &&
    !p.blocked.includes(m.pattern!) &&
    (!p.notes.trim() || p.reviewed) &&
    (p.gear.includes('Academia completa') || m.gear.every((x) => p.gear.includes(x)))
  );
}
// Manual editing stays available without a complete profile. With restrictions,
// the editor and generator must agree on verified movement and equipment.
export function needsReview(e: Exercise, p: Preferences) {
  return (
    p.avoid.includes(e.id) || ((p.blocked.length > 0 || !!p.notes.trim()) && !compatible(e, p))
  );
}
export function minutes(entries: Entry[]) {
  const seconds = entries.reduce((sum, e, i) => {
    const sets = Math.max(Number(e.sets) || 3, Number(e.minimum) || 1);
    const complex = e.exercise && metadata(e.exercise).category === 'Multiarticular';
    const execution = Number(e.plannedSeconds) || (complex ? 75 : 60);
    const transition = i === 0 ? 90 : 120;
    return sum + transition + execution * sets + ((sets - 1) * duration(e.rest)) / 1000;
  }, 0);
  return Math.ceil(seconds / 60);
}
export function blankEntry(exercise: Exercise): Entry {
  return { exercise, rest: '', sets: '', method: 'Tradicional', protocol: '' };
}
function pools(split: string) {
  if (split === splits[1]) return [upper, [...lower, 'Core']];
  if (split === splits[2])
    return [
      ['Peito', 'Ombros', 'Tríceps'],
      ['Costas', 'Bíceps'],
      [...lower, 'Core'],
    ];
  return [groups];
}
// Only repetition and group diversity change as the plan fills up.
function candidatesFor(p: Preferences, familiar: Set<string>) {
  return catalog.flatMap((e) => {
    const m = metadata(e);
    if (!matchesProfile(e, p, m)) return [];
    const matches = (goal: string) => {
      switch (goal) {
        case 'Força':
          return m.category === 'Multiarticular';
        case 'Hipertrofia':
          return m.category === 'Isolado';
        case 'Condicionamento físico':
          return e.equipment === 'Peso corporal';
        case 'Resistência muscular':
          return m.difficulty === 0;
        case 'Manutenção':
          return familiar.has(e.id);
        default:
          return false;
      }
    };
    const emphasis = matches(p.primary);
    const secondary = objectives.filter(
      (g) => g !== p.primary && p.secondary.includes(g) && m.goals.includes(g) && matches(g),
    );
    const base =
      Number(p.priorities.includes(m.group)) * 18 +
      Number(p.favorites.includes(e.id)) * 12 +
      Number(p.categories.includes(m.category)) * 6 +
      Number(emphasis) * 5 +
      secondary.length * 2 +
      Number(familiar.has(e.id)) * 3;
    const reason =
      e.name +
      ' · ' +
      [
        m.group,
        m.category,
        m.gear.join(' + '),
        emphasis ? 'objetivo principal · ' + p.primary : '',
        ...secondary.map((g) => 'objetivo secundário · ' + g),
        p.categories.includes(m.category) ? 'categoria preferida' : '',
        p.favorites.includes(e.id) ? 'favorito' : '',
        p.priorities.includes(m.group) ? 'prioridade' : '',
        familiar.has(e.id) ? 'já registrado' : '',
      ]
        .filter(Boolean)
        .join(' · ');

    return [{ exercise: e, group: m.group, base, reason }];
  });
}
export function generate(p: Preferences, history: Workout[], split = splitFor(p)) {
  const error = validate(p);
  if (error || !splits.includes(split)) throw Error(error || 'Divisão indisponível.');
  const familiar = new Set(
    history
      .filter((w) => w.ended !== null)
      .flatMap((w) =>
        w.entries.filter((e) => e.logs.some((l) => l.done)).map((e) => e.exercise.id),
      ),
  );
  const used = new Map<string, number>();
  const available = candidatesFor(p, familiar);
  const days = p.days.map((v) => weekdays.indexOf(v)).sort((a, b) => a - b);
  const reasons: string[] = [
    split + ' · ' + days.length + ' dia(s) por semana · ' + p.level + ' · ' + p.primary + '.',
  ];
  reasons.push(
    split !== splitFor(p)
      ? 'Divisão escolhida por você.'
      : p.full
        ? 'Você priorizou o corpo inteiro.'
        : split === splits[0]
          ? 'Corpo inteiro reúne superiores e inferiores nos dias disponíveis.'
          : split === splits[1]
            ? 'A divisão alterna superiores e inferiores nos dias escolhidos.'
            : 'A divisão distribui os movimentos de empurrar, puxar e treinar pernas em dias diferentes.',
    'Limite por sessão · ' + p.minutes + ' min, incluindo os descansos.',
  );
  const warnings: string[] = [];
  const rotation = pools(split);
  if (days.length < rotation.length)
    warnings.push('A divisão tem mais etapas que dias disponíveis. Confira a cobertura da semana.');
  const sessions = days.map((day, i) => {
    const focus = rotation[i % rotation.length]!;
    const entries: Entry[] = [];
    const seen = new Set<string>();
    const candidates = available.filter((e) => focus.includes(e.group));
    while (candidates.length && entries.length < 12) {
      const slot = entries.length;
      const bucket = split === splits[0] && slot < 2 ? (slot === 0 ? upper : lower) : focus;
      const pool = candidates.filter((e) => bucket.includes(e.group));
      const score = (item: (typeof candidates)[number]) =>
        item.base - (used.get(item.exercise.id) ?? 0) * 9 - Number(seen.has(item.group)) * 40;
      const pick = (pool.length ? pool : candidates).reduce((best, current) => {
        const delta = score(current) - score(best);
        return delta > 0 || (delta === 0 && current.exercise.id < best.exercise.id)
          ? current
          : best;
      });
      const entry = blankEntry(pick.exercise);
      if (minutes([...entries, entry]) > p.minutes) {
        candidates.splice(candidates.indexOf(pick), 1);
        continue;
      }
      entries.push(entry);
      candidates.splice(candidates.indexOf(pick), 1);
      seen.add(pick.group);
      used.set(pick.exercise.id, (used.get(pick.exercise.id) ?? 0) + 1);
      reasons.push(pick.reason);
    }
    if (entries.length && minutes(entries) < p.minutes * 0.85)
      warnings.push(
        weekdays[day] +
          ' · abaixo do tempo escolhido. Não há mais opções compatíveis que caibam no tempo e no limite da ficha.',
      );
    if (!entries.length)
      warnings.push(
        weekdays[day] + ': sem opções compatíveis. Revise a divisão ou a disponibilidade.',
      );
    if (split === splits[0] && (!upper.some((x) => seen.has(x)) || !lower.some((x) => seen.has(x))))
      warnings.push(weekdays[day] + ': confira a cobertura de superiores e inferiores.');
    const template: Template = {
      id: '',
      name: 'Treino ' + String.fromCharCode(65 + i) + ' · ' + weekdays[day],
      entries,
      revision: 0,
      archived: false,
    };
    return { day, template };
  });
  const plan: Plan = {
    id: '',
    name: 'Plano de ' + p.primary.toLowerCase(),
    revision: 0,
    active: false,
    split,
    sessions,
  };
  for (const group of p.priorities)
    if (!sessions.some((s) => s.template.entries.some((e) => metadata(e.exercise).group === group)))
      warnings.push('Prioridade sem opção selecionada · ' + group);
  return { plan, reasons, warnings };
}
export function analyze(t: Template, p: Preferences) {
  const notices: string[] = [],
    seen = new Set<string>(),
    covered = new Set<string>();
  for (const { exercise: e } of t.entries) {
    const m = metadata(e);
    covered.add(m.group);
    if (seen.has(e.id)) notices.push('Repetido · ' + e.name + ' · remova uma ocorrência.');
    seen.add(e.id);
    if (!matchesProfile(e, p, m)) {
      const other = catalog.find(
        (x) =>
          metadata(x).group === m.group &&
          compatible(x, p) &&
          !t.entries.some((a) => a.exercise.id === x.id),
      );
      notices.push(
        'Revise equipamento, nível e restrições · ' +
          e.name +
          (other ? ' · alternativa: ' + other.name : ' · revise antes de usar.'),
      );
    }
  }
  if (p.minutes && minutes(t.entries) > p.minutes)
    notices.push('Tempo estimado acima da disponibilidade. Revise a quantidade de exercícios.');
  const missing = (p.full ? groups : p.priorities).filter((x) => !covered.has(x));
  if (missing.length)
    notices.push('Sem exercício principal · ' + missing.join(', ') + '. Confira os demais dias.');
  return notices;
}
export function replaceExercise(t: Template, index: number, e: Exercise): Template {
  if (!t.entries[index] || t.entries.some((x) => x.exercise.id === e.id))
    throw Error('Exercício indisponível.');
  return { ...t, entries: t.entries.map((x, i) => (i === index ? blankEntry(e) : x)) };
}
