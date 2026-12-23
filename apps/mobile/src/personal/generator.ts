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
  const m = metadata(e);
  return (
    m.verified &&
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
  return Math.ceil(
    entries.reduce(
      (n, e) =>
        n +
        90 +
        Math.max(Number(e.sets) || 3, Number(e.minimum) || 1) * (60 + duration(e.rest) / 1000),
      0,
    ) / 60,
  );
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
  const available = catalog.filter((e) => compatible(e, p));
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
    const candidates = available.filter((e) => focus.includes(metadata(e).group));
    const matches = (e: Exercise, goal: string) => {
      const m = metadata(e);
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
    const otherGoals = (e: Exercise) =>
      objectives.filter(
        (g) =>
          g !== p.primary &&
          p.secondary.includes(g) &&
          metadata(e).goals.includes(g) &&
          matches(e, g),
      );
    const score = (e: Exercise) => {
      const m = metadata(e);
      const emphasis = matches(e, p.primary);
      return (
        Number(p.priorities.includes(m.group)) * 18 +
        Number(p.favorites.includes(e.id)) * 12 +
        Number(p.categories.includes(m.category)) * 6 +
        Number(emphasis) * 5 +
        otherGoals(e).length * 2 +
        Number(familiar.has(e.id)) * 3 -
        (used.get(e.id) ?? 0) * 9 -
        Number(seen.has(m.group)) * 40
      );
    };
    while (
      candidates.length &&
      entries.length < Math.min(focus.length + 1, 4 + levels.indexOf(p.level))
    ) {
      const slot = entries.length;
      const bucket = split === splits[0] && slot < 2 ? (slot === 0 ? upper : lower) : focus;
      const pool = candidates.filter((e) => bucket.includes(metadata(e).group));
      const pick = (pool.length ? pool : candidates).sort(
        (a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1),
      )[0]!;
      const entry = blankEntry(pick);
      if (minutes([...entries, entry]) > p.minutes) break;
      entries.push(entry);
      candidates.splice(candidates.indexOf(pick), 1);
      const m = metadata(pick);
      seen.add(m.group);
      used.set(pick.id, (used.get(pick.id) ?? 0) + 1);
      reasons.push(
        pick.name +
          ' · ' +
          [
            m.group,
            m.category,
            m.gear.join(' + '),
            matches(pick, p.primary) ? 'objetivo principal · ' + p.primary : '',
            ...otherGoals(pick).map((g) => 'objetivo secundário · ' + g),
            p.categories.includes(m.category) ? 'categoria preferida' : '',
            p.favorites.includes(pick.id) ? 'favorito' : '',
            p.priorities.includes(m.group) ? 'prioridade' : '',
            familiar.has(pick.id) ? 'já registrado' : '',
          ]
            .filter(Boolean)
            .join(' · '),
      );
    }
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
    if (!compatible(e, p)) {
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
