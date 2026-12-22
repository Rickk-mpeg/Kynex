import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import { catalog, normalize } from '../src/strength/catalog.ts';
import {
  repository,
  start,
  seconds,
  pause,
  progress,
  validSet,
  methods,
} from '../src/strength/model.ts';
import { readFileSync } from 'node:fs';
const media = JSON.parse(readFileSync(new URL('../src/strength/media.json', import.meta.url), 'utf8'));

const entry = {
  exercise: catalog[0],
  method: 'Drop Set',
  rest: '',
  protocol: 'Etapas pessoais',
  sets: '2',
};
const plan = { name: 'Teste', id: 'p', revision: 0, archived: false, entries: [entry] };
function setup() {
  const db = database();
  migrate(db);
  return { db, store: repository(db, 'a') };
}
test('migra perfil v1, começa sem fichas e mantém o tema', () => {
  const db = database();
  db.execSync(
    "CREATE TABLE device_preferences(owner_id TEXT PRIMARY KEY, theme TEXT); CREATE TABLE profile_cache(id TEXT PRIMARY KEY); CREATE TABLE onboarding_state(owner_id TEXT,pending INTEGER); INSERT INTO device_preferences VALUES ('a','dark'); PRAGMA user_version=1",
  );
  migrate(db);
  migrate(db);
  assert.equal(localStore(db).read('a').theme, 'dark');
  assert.deepEqual(repository(db, 'a').read().templates, []);
});
test('criar ficha vazia, editar, duplicar, arquivar, restaurar, excluir e isolar contas', () => {
  const { db, store } = setup();
  store.save({ ...plan, entries: [] });
  store.save({ ...plan, revision: 1 });
  const saved = store.read().templates[0];
  assert.equal(saved.revision, 2);
  store.save({ ...saved, id: 'copy', revision: 0 });
  store.save({ ...saved, archived: true });
  const archived = store.read().templates[0];
  assert.equal(archived.archived, true);
  store.save({ ...archived, archived: false });
  assert.equal(store.read().templates[0].archived, false);
  store.add({ ...catalog[0], id: 'custom' });
  assert.equal(repository(db, 'b').read().custom.length, 0);
  assert.equal(repository(db, 'b').deleteTemplate('p'), 0);
  assert.equal(store.read().templates.length, 2);
  store.deleteTemplate('p');
  assert.deepEqual(
    store.read().templates.map((t) => t.id),
    ['copy'],
  );
});
test('sessão única recuperável, histórico imutável, finalização atômica', () => {
  const { db, store } = setup();
  store.save(plan);
  const w = start('w', store.read().templates[0], 100);
  assert.deepEqual(w.entries[0].logs[0], { load: '', reps: '', done: false });
  store.begin(w);
  assert.throws(() => store.begin({ ...w, id: 'other' }));
  assert.throws(() => store.finish(w, 200));
  w.entries[0].logs[0] = { load: '2,5', reps: '4', done: true };
  store.update(w);
  store.deleteTemplate('p');
  assert.deepEqual(repository(db, 'a').read().active, w);
  assert.equal(repository(db, 'b').read().active, undefined);
  db.execSync(
    "CREATE TRIGGER stop BEFORE INSERT ON strength_records BEGIN SELECT RAISE(ABORT,'interrompido'); END",
  );
  assert.throws(() => store.finish(w, 300));
  assert.deepEqual(store.read().active, w);
  db.execSync('DROP TRIGGER stop');
  store.finish(w, 400);
  assert.throws(() => store.finish(w, 500));
  const { history, active } = store.read();
  assert.equal(active, undefined);
  assert.equal(history.length, 1);
  assert.equal(history[0].entries[0].protocol, entry.protocol);
  const [point] = progress(history, entry.exercise.id);
  assert.equal(point.load, 2.5);
  assert.equal(point.reps, 4);
  assert.equal(point.logs.length, 1);
});
test('descanso por horário absoluto, pausa e retomada após bloqueio', () => {
  const w = { ...start('x', plan, 1000), restUntil: 16000 };
  const paused = pause(w, 6000);
  assert.deepEqual(seconds(paused, 100000), { rest: 10, elapsed: 5 });
  const resumed = pause(paused, 11000);
  assert.deepEqual(seconds(resumed, 18000), { rest: 3, elapsed: 12 });
  assert.equal(seconds(resumed, 30000).rest, 0);
});
test('métodos sem prescrição e validação dos valores digitados', () => {
  for (const method of methods) {
    const w = start('x', { ...plan, entries: [{ ...entry, method, sets: '' }] }, 0);
    assert.equal(w.entries[0].method, method);
    assert.equal(w.entries[0].logs[0].reps, '');
  }
  assert.ok(validSet({ load: '', reps: '1' }));
  for (const load of ['-1', '1,,', 'NaN']) assert.ok(!validSet({ load, reps: '1' }));
  assert.ok(!validSet({ load: '1', reps: '0' }));
});
test('catálogo pesquisável, IDs únicos, GIFs locais identificados', () => {
  assert.equal(new Set(catalog.map((e) => e.id)).size, catalog.length);
  assert.equal(normalize(' Flexão '), 'flexao');
  for (const [id, uri] of Object.entries(media)) {
    assert.ok(catalog.some((e) => e.id === id));
    assert.equal(Buffer.from(uri.split(',')[1], 'base64').subarray(0, 6).toString(), 'GIF89a');
  }
});

test('reinicialização da demonstração apaga todos os registros de teste e preserva outras contas', () => {
  const { db, store } = setup();
  const other = repository(db, 'b');
  store.save(plan);
  other.save(plan);
  store.add(catalog[0]);
  store.begin(start('s', plan, 100));
  localStore(db).clear('a', true);
  assert.deepEqual(store.read(), { templates: [], custom: [], history: [], active: undefined });
  assert.equal(other.read().templates.length, 1);
});
