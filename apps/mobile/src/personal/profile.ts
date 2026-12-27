import type { SQLiteDatabase } from 'expo-sqlite';
import type { Template } from '../strength/model';
export const objectives = [
  'Hipertrofia',
  'Força',
  'Resistência muscular',
  'Condicionamento físico',
  'Manutenção',
];
export const levels = ['Iniciante', 'Intermediário', 'Avançado'];
export const weekdays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
export const groups = [
  'Peito',
  'Costas',
  'Ombros',
  'Bíceps',
  'Tríceps',
  'Quadríceps',
  'Posteriores',
  'Glúteos',
  'Panturrilhas',
  'Core',
];
export const equipment = [
  'Academia completa',
  'Máquina',
  'Halteres',
  'Barra',
  'Faixa',
  'Peso corporal',
  'Banco',
  'Polia',
];
export const splits = ['Corpo inteiro', 'Superior / Inferior', 'Empurrar / Puxar / Pernas'];
export type Preferences = {
  modalities?: string[];
  primary: string;
  secondary: string[];
  level: string;
  days: string[];
  minutes: number;
  priorities: string[];
  full: boolean;
  gear: string[];
  favorites: string[];
  avoid: string[];
  categories: string[];
  blocked: string[];
  notes: string;
  reviewed: boolean;
};
export type Plan = {
  id: string;
  name: string;
  revision: number;
  active: boolean;
  split: string;
  sessions: { day: number; template: Template }[];
};
export const blankProfile = (): Preferences => ({
  primary: '',
  secondary: [],
  level: '',
  days: [],
  minutes: 60,
  priorities: [],
  full: false,
  gear: [],
  favorites: [],
  avoid: [],
  categories: [],
  blocked: [],
  notes: '',
  reviewed: false,
});
export function choosePrimary(p: Preferences, primary: string) {
  const secondary = p.secondary.flatMap((g) =>
    g === primary ? (p.primary && p.primary !== primary ? [p.primary] : []) : [g],
  );
  return { ...p, primary, secondary: [...new Set(secondary)] };
}
export function validate(p: Preferences) {
  if (!objectives.includes(p.primary) || !levels.includes(p.level))
    return 'Escolha o objetivo principal e sua experiência.';
  if (
    !p.days.length ||
    p.days.some((d) => !weekdays.includes(d)) ||
    new Set(p.days).size !== p.days.length
  )
    return 'Escolha os dias de treino.';
  if (!Number.isInteger(p.minutes) || p.minutes < 10 || p.minutes > 300)
    return 'Informe de 10 a 300 minutos por sessão.';
  if (p.secondary.some((g) => !objectives.includes(g) || g === p.primary))
    return 'Revise os objetivos secundários.';
  if (!p.gear.some((g) => equipment.includes(g))) return 'Escolha os equipamentos disponíveis.';
  if (p.notes.trim() && !p.reviewed)
    return 'Revise as restrições com um profissional e marque os movimentos e exercícios a evitar antes de gerar.';
  return '';
}
export function profile(db: SQLiteDatabase, owner: string) {
  return {
    read(): Preferences {
      const row = db.getFirstSync<{ payload: string }>(
        'SELECT payload FROM training_profiles WHERE owner=?',
        owner,
      );
      return { ...blankProfile(), ...(row ? JSON.parse(row.payload) : {}) };
    },
    save(p: Preferences, draft = false) {
      if (!draft && validate(p)) throw Error(validate(p));
      db.runSync('INSERT OR REPLACE INTO training_profiles VALUES(?,?)', owner, JSON.stringify(p));
    },
  };
}
