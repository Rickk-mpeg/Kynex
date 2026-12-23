import { generate } from '../src/personal/generator.ts';
import { levels, objectives, blankProfile, weekdays } from '../src/personal/profile.ts';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const pref = {
  ...blankProfile(),
  primary: objectives[0],
  level: levels[1],
  gear: ['Academia completa'],
  minutes: 60,
  days: weekdays.slice(0, 3),
};
const cases = [];
for (const primary of objectives)
  for (const level of levels)
    for (let count = 1; count <= 7; count++)
      for (const minutes of [30, 45, 60, 90]) {
        const p = { ...pref, level, primary, days: weekdays.slice(0, count), minutes };
        cases.push(p, {
          ...p,
          favorites: ['Pushups', '75'],
          gear: ['Banco', 'Peso corporal', 'Halteres'],
          blocked: ['Elevação lateral'],
          secondary: objectives.slice(1, 4),
          avoid: ['73'],
          priorities: ['Peito', 'Bíceps'],
          categories: ['Core'],
        });
      }
const history = [
  { ended: 100, entries: [{ exercise: { id: 'Pushups' }, logs: [{ done: true }] }] },
];
const result = cases.map((p) => generate(p, history));
// Compare the complete output of this fixture across revisions before comparing timings.
console.log('Output SHA-256', createHash('sha256').update(JSON.stringify(result)).digest('hex'));
const times = [];
for (let n = 0; n < 5; n++) {
  const t = performance.now();
  for (const p of cases) generate(p, history);
  times.push(+(performance.now() - t).toFixed(1));
}
console.log({
  profiles: cases.length,
  milliseconds: times,
  medianMs: times.toSorted((a, b) => a - b)[2],
});
