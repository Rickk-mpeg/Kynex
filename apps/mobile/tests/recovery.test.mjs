import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recovery } from '../src/journey/recovery.ts';
import { regions, musclesFor } from '../src/journey/muscles.ts';
import { catalog, isManualCatalogExercise } from '../src/strength/catalog.ts';
import { dayKey } from '../src/journey/dates.ts';
const now = +new Date(2026, 11, 23, 10),
  hour = 3600000;
const training = (id, age, effort) => ({
  id,
  ended: now - age * hour,
  entries: [{ exercise: catalog[0], effort, logs: [{ done: true }] }],
});
test('53 exercícios de catálogo com regiões principal e secundárias coerentes', () => {
  assert.equal(catalog.length, 53);
  assert.equal(catalog.filter(e => !isManualCatalogExercise(e.id)).length, 43);
  for (const e of catalog) {
    const m = musclesFor(e);
    assert.ok(m);
    assert.ok(regions.includes(m.primary));
    assert.ok(!m.secondary.includes(m.primary));
    assert.ok(m.secondary.every((x) => regions.includes(x)));
  }
  assert.equal(musclesFor({ id: 'custom', muscle: 'biceps' }).primary, 'Bíceps');
  assert.equal(musclesFor({ id: 'custom', muscle: 'outro' }), undefined);
});
test('sem dados, dia local, regiões secundárias e janela transcorrida', () => {
  const today = training('a', 1);
  const result = recovery([today, today], now);
  assert.equal(result.Peitoral.status, 'Hoje');
  assert.equal(result.Peitoral.hits.length, 1);
  assert.equal(result['Tríceps'].hits[0].role, 'Secundário');
  assert.equal(result.Lombar.status, 'Sem registro');
  const previous = recovery([training('a', 27)], now);
  assert.equal(previous.Peitoral.status, 'Em recuperação');
  assert.equal(previous['Tríceps'].status, 'Janela transcorrida');
  assert.equal(recovery([training('w', 90)], now).Peitoral.status, 'Janela transcorrida');
});
test('esforço, sobreposição e dia de encerramento independem da ordem', () => {
  const older = training('a', 44, 'Intenso'),
    newer = training('b', 35, 'Leve');
  assert.equal(recovery([newer], now).Peitoral.status, 'Janela transcorrida');
  assert.equal(recovery([newer, older], now).Peitoral.status, 'Em recuperação');
  assert.deepEqual(recovery([newer, older], now), recovery([older, newer], now));
  assert.equal(recovery([{ ...newer, localDate: dayKey(now) }], now).Peitoral.status, 'Hoje');
  const x = training('x', 37),
    y = training('y', 39);
  assert.equal(recovery([x, y], now).Peitoral.status, 'Em recuperação');
});
test('treinos abertos, futuros ou sem séries confirmadas não geram estímulo', () => {
  const empty = training('x', 1);
  empty.entries[0].logs[0].done = false;
  assert.equal(
    recovery([empty, { ...training('y', 2), ended: null }, training('future', -1)], now).Peitoral
      .status,
    'Sem registro',
  );
});
