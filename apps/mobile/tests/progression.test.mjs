import test from 'node:test';
import assert from 'node:assert/strict';
import {
  start,
  completeNext,
  undoLast,
  closeExercise,
  validTargets,
  difference,
  latestLoad,
  progress,
} from '../src/strength/model.ts';
import { classification } from '../src/journey/rewards.ts';
import { catalog } from '../src/strength/catalog.ts';
const entry = {
  exercise: catalog[0],
  sets: '3',
  minimum: '2',
  rest: '0',
  method: 'Tradicional',
  protocol: '',
};
const plan = { id: 'p', name: 'A', revision: 1, entries: [entry] };
test('validar metas configuráveis e preservar ficha livre', () => {
  for (const [minimum, sets, ok] of [
    ['2', '1', false],
    ['0', '', false],
    ['', '', true],
    ['3', '', true],
    ['1', '1', true],
    ['', '0', false],
    ['a', '', false],
  ])
    assert.equal(validTargets({ minimum, sets }), ok);
});
test('série adicional explícita, sem repetição por toque e com desfazer', () => {
  let w = start('w', plan, 0);
  for (let i = 0; i < 3; i++) {
    w = completeNext(w, 0, i, (i + 1) * 1000, String(i));
    assert.equal(classification(w.entries[0]), ['Incompleto', 'Válido', 'Concluído'][i]);
  }
  assert.equal(completeNext(w, 0, 3, 4000, 'a'), w);
  const extra = completeNext(w, 0, 3, 4000, 'b', true);
  assert.equal(classification(extra.entries[0]), 'Adicional');
  assert.equal(completeNext(extra, 0, 3, 5000, 'c', true), extra);
  const undone = undoLast(extra, 'b');
  assert.equal(undone.entries[0].logs.length, 3);
  assert.equal(classification(undone.entries[0]), 'Concluído');
});
test('encerrar parcialmente não inventa registros nem exige carga', () => {
  const w = completeNext(start('w', plan, 0), 0, 0, 1000, 'a');
  const result = closeExercise(w, 0, '', 2000);
  assert.equal(result.entries[0].closed, true);
  assert.equal(result.entries[0].loadRecord, undefined);
  assert.equal(classification(result.entries[0]), 'Incompleto');
});
test('última carga, maior carga e variação são distintas e isoladas', () => {
  const w = completeNext(start('w', plan, 0), 0, 0, 1000, 'a');
  w.entries[0].logs[0].load = '15';
  const result = closeExercise(w, 0, '12,5', 2000);
  const history = [{ ...result, id: 'x', entries: [] }, result];
  assert.equal(progress(history, entry.exercise.id)[0].load, 15);
  assert.equal(latestLoad(history, entry.exercise.id).value, '12,5');
  assert.equal(latestLoad(history, 'other'), undefined);
  assert.equal(difference('12,5', '15'), '-2,5 kg');
  assert.equal(difference('12', '12.0'), 'Mesma carga');
  assert.equal(difference('0,30', '0.1'), '+0,2 kg');
  assert.equal(difference('', '12'), null);
});
