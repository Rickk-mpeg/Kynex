import { volume, alternatives, substitute } from '../src/strength/insights.ts';
import { blankProfile } from '../src/personal/profile.ts';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import { catalog, normalize, exerciseIndex, exerciseQuery, matchesExercise, isCatalogDuplicate } from '../src/strength/catalog.ts';
import {
  repository,
  start,
  seconds,
  pause,
  progress,
  validSet,
  methods,
  completeNext,
  closeExercise,
  undoLast,
  clearRest,
  latestLoad,
  currentExercise,
  nextSeries,
  editCompletedLog,
  noteWorkout,
  noteExercise,
} from '../src/strength/model.ts';
import { exportSharedTemplate, importSharedTemplate, exportLocalTemplate, importLocalTemplate } from '../src/strength/transfer.ts';
import { readFileSync } from 'node:fs';
const media = JSON.parse(
  readFileSync(new URL('../src/strength/media.json', import.meta.url), 'utf8'),
);

const entry = {
  exercise: catalog[0],
  method: 'Drop Set',
  rest: '0',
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
test('rejeitar ficha vazia, editar, duplicar, arquivar, restaurar, excluir e isolar contas', () => {
  const { db, store } = setup();
  assert.throws(() => store.save({ ...plan, entries: [] }));
  assert.equal(store.read().templates.length, 0);
  store.save(plan);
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
  store.change(w.id, () => w);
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
  assert.deepEqual(seconds(paused, 100000), { rest: 0, elapsed: 5 });
  const resumed = pause(paused, 11000);
  assert.deepEqual(seconds(resumed, 18000), { rest: 0, elapsed: 12 });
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

test('prévia não cria sessão; série sequencial, descanso, duplicatas e retomada', () => {
  const { db, store } = setup();
  const configured = {
    ...plan,
    entries: [
      { ...entry, rest: '10', plannedReps: '10–12' },
      { ...entry, exercise: catalog[1] },
    ],
  };
  store.save(configured);
  assert.equal(store.active(), undefined);
  const workout = start('new', configured, 1000);
  store.begin(workout);
  const first = store.change('new', (w) => completeNext(w, 0, 0, 2000, 'rest1'));
  assert.equal(first.entries[0].logs[0].done, true);
  assert.equal(first.entries[0].logs[0].reps, '');
  assert.equal(first.entries[0].logs[0].load, '');
  assert.equal(seconds(first, 2000).rest, 10);
  assert.deepEqual(
    store.change('new', (w) => completeNext(w, 0, 0, 2001, 'dup')),
    first,
  );
  assert.deepEqual(
    store.change('new', (w) => completeNext(w, 0, 1, 2500, 'early')),
    first,
  );
  const recovered = repository(db, 'a').active();
  assert.deepEqual(recovered, first);
  const paused = store.change('new', (w) => pause(w, 3000));
  assert.equal(paused.restAlert, undefined);
  assert.equal(paused.restUntil, null);
  assert.equal(seconds(paused, 9000).elapsed, 2);
  assert.deepEqual(
    store.change('new', (w) => completeNext(w, 0, 1, 9000, 'paused')),
    JSON.parse(JSON.stringify(paused)),
  );
  const resumed = store.change('new', (w) => pause(w, 10000));
  assert.equal(seconds(resumed, 10000).rest, 0);
  const second = store.change('new', (w) => completeNext(w, 0, 1, 11000, 'rest2'));
  assert.equal(second.entries[0].logs.filter((l) => l.done).length, 2);
  assert.equal(nextSeries(second.entries[0]), -1);
  assert.equal(store.claimRest('new', 'rest2').restAlert.status, 'claimed');
  assert.equal(store.claimRest('new', 'rest2'), undefined);
  assert.equal(repository(db, 'a').claimRest('new', 'rest2'), undefined);
  const closed = store.change('new', (w) => closeExercise(w, 0, '2,5', 12000));
  assert.deepEqual(closed.entries[0].loadRecord, { value: '2,5', at: 12000 });
  assert.equal(currentExercise(closed), 1);
  const skipped = store.change('new', clearRest);
  assert.equal(skipped.restAlert, undefined);
  assert.equal(store.claimRest('new', 'rest2'), undefined);
  const final = store.finish(workout, 13000); // stale UI snapshot must not erase committed progress
  assert.equal(final.entries[0].logs.length, 2);
  assert.equal(latestLoad([final], entry.exercise.id).value, '2,5');
  const point = progress([final], entry.exercise.id)[0];
  assert.equal(point.reps, null);
  assert.equal(point.load, 2.5);
});
test('sem meta, carga opcional, desfazer e detalhes reais sem inventar dados', () => {
  const w = start('free', { ...plan, entries: [{ ...entry, sets: '' }] }, 1000);
  const a = completeNext(w, 0, 0, 2000, 'a');
  assert.equal(nextSeries(a.entries[0]), 1);
  assert.equal(completeNext(a, 0, 1, 2010, 'double'), a);
  const b = completeNext(a, 0, 1, 3000, 'b');
  const undone = undoLast(b, 'b');
  assert.equal(undone.entries[0].logs[1].done, false);
  assert.equal(undoLast(undone, 'b'), undone);
  const edited = editCompletedLog(undone, 0, 0, { reps: '5' });
  const finished = closeExercise(edited, 0, '', 3500);
  assert.equal(finished.entries[0].closed, true);
  assert.equal(finished.entries[0].loadRecord, undefined);
  assert.equal(progress([finished], entry.exercise.id)[0].reps, 5);
});
test('alertas diretos independentes inclusive se áudio falhar ou vibração indisponível', async () => {
  const { signalRest } = await import('../src/strength/alertPolicy.ts');
  const calls = [];
  await signalRest(
    () => calls.push('vibração'),
    async () => {
      calls.push('som');
      throw Error('sem áudio');
    },
  );
  await signalRest(
    () => {
      calls.push('vibração');
      throw Error('sem hardware');
    },
    async () => {
      calls.push('som');
    },
  );
  assert.deepEqual(calls, ['vibração', 'som', 'vibração', 'som']);
});

test('volume só com dados reais, troca mantém descanso e respeita exclusões', () => {
  const p = { ...blankProfile(), gear: ['Academia completa'], level: 'Avançado' };
  const w = start(
    'x',
    { ...plan, entries: [{ ...entry, method: 'Tradicional', protocol: '' }] },
    1000,
  );
  const next = alternatives(w, p)[0];
  assert.ok(next);
  assert.equal(substitute(w, { ...p, avoid: [next.id] }, 0, entry.exercise.id, next), w);
  const updated = substitute(w, p, 0, entry.exercise.id, next);
  assert.equal(updated.entries[0].exercise.id, next.id);
  assert.equal(updated.entries[0].rest, entry.rest);
  const done = completeNext(updated, 0, 0, 2000, 'set');
  assert.ok(alternatives(done, p).length);
  assert.deepEqual(alternatives(completeNext(done, 0, 1, 3000, 'set2'), p), []);
  assert.equal(volume(done).known, 0);
  const edited = editCompletedLog(done, 0, 0, { load: '2,5', reps: '10' });
  assert.deepEqual(volume(edited), { known: 1, total: 1, kg: 25 });
});

test('notas privadas persistem no treinos e revisões ficam isoladas por conta', () => {
  const { db, store } = setup();
  store.save(plan);
  store.save({...plan, revision: 1, name: 'Editada'});
  assert.deepEqual(store.revisions('p').map(t => [t.revision, t.name]), [[2, 'Editada'], [1, 'Teste']]);
  assert.deepEqual(repository(db, 'b').revisions('p'), []);
  store.begin(start('notes', plan, 1000));
  store.change('notes', w => noteWorkout(w, 'Observação do treino'));
  store.change('notes', w => noteExercise(w, 0, entry.exercise.id, 'Observação pessoal'));
  const current = store.active();
  assert.equal(noteExercise(current, 0, 'other', 'não deve entrar'), current);
  assert.equal(noteWorkout(current, 'x'.repeat(1001)), current);
  store.change('notes', w => completeNext(w, 0, 0, 2000, 'done'));
  const ended = store.finish(current, 3000);
  assert.equal(ended.note, 'Observação do treino');
  assert.equal(ended.entries[0].note, 'Observação pessoal');
  assert.equal(noteWorkout(ended, 'não deve alterar'), ended);
  assert.deepEqual(repository(db, 'b').read().history, []);
});

test('substituição após uma série preserva registro, nota, descanso e metas restantes', () => {
  const p = {...blankProfile(), gear: ['Academia completa'], level: 'Avançado'};
  let w = start('split', {...plan, entries: [{...entry, method:'Tradicional', protocol:'', minimum:'2', sets:'3', rest:'60'}]}, 1000);
  w = completeNext(w, 0, 0, 2000, 'a');
  w = editCompletedLog(w, 0, 0, {load:'2', reps:'3'});
  w = noteExercise(w, 0, entry.exercise.id, 'Nota pessoal');
  const next = alternatives(w, p)[0];
  assert.ok(next);
  const updated = substitute(w, p, 0, entry.exercise.id, next, 3000);
  assert.equal(updated.entries.length, 2);
  assert.deepEqual(updated.entries[0].logs, w.entries[0].logs.filter(l => l.done));
  assert.equal(updated.entries[0].exercise.id, entry.exercise.id);
  assert.equal(updated.entries[0].note, 'Nota pessoal');
  assert.equal(updated.entries[0].closed, true);
  assert.equal(updated.entries[1].sets, '2');
  assert.equal(updated.entries[1].minimum, '1');
  assert.equal(updated.entries[1].note, undefined);
  assert.ok(updated.entries[1].logs.every(l => !l.done && !l.load));
  assert.deepEqual(seconds(updated, 3000), seconds(w, 3000));
  assert.equal(substitute(updated, p, 0, entry.exercise.id, next, 3001), updated);
});

test('busca com aliases, acentos, equipamento e termos combinados preserva IDs', () => {
  assert.ok(matchesExercise(exerciseIndex(catalog.find(e => e.id === '73')), exerciseQuery('bench press barra')));
  assert.ok(matchesExercise(exerciseIndex(catalog.find(e => e.id === '73')), exerciseQuery('SÚPINO PEITO')));
  assert.equal(matchesExercise(exerciseIndex(catalog[0]), exerciseQuery('supino elástico')), false);
  assert.equal(catalog.filter(e => isCatalogDuplicate(e.id)).length, 1);
  assert.ok(catalog.length >= 53);
});

test('ficha JSON é validada, copiada com novo ID e nunca carrega histórico, identidade ou notas privadas', () => {
  const {db, store} = setup();
  const original = {...plan, planId:'privado', planName:'privado', owner:'privado', entries:[{...entry, note:'privado', logs:[{load:'99'}]}]};
  const raw = exportSharedTemplate(original);
  assert.ok(!raw.includes('privado') && !raw.includes('Etapas pessoais') && !raw.includes('logs'));
  const imported = importSharedTemplate(raw, 'copia');
  assert.equal(imported.id, 'copia');
  assert.equal(imported.entries[0].protocol, '');
  store.save(plan);
  store.save(imported);
  assert.equal(store.read().templates.length, 2);
  assert.equal(repository(db,'b').read().templates.length, 0);
  for (const mutate of [
    j => j.version = 2,
    j => j.owner = 'forjado',
    j => j.entries[0].exerciseId = 'desconhecido',
    j => j.entries[0].sets = '100',
    j => j.entries[0].minimum = '3',
    j => j.entries.push(j.entries[0]),
    j => j.entries[0].protocol = 'privado',
    j => j.entries[0].plannedReps = 'texto livre',
  ]) {
    const j = JSON.parse(raw);
    mutate(j);
    assert.throws(() => importSharedTemplate(JSON.stringify(j), 'outro'));
  }
  assert.throws(() => importSharedTemplate('x'.repeat(64001),'outro'));
  const custom = {...catalog[0], id:'meu-exercicio'};
  const mine = {...plan, entries:[{...entry, exercise:custom}]};
  const local = exportLocalTemplate(mine, [custom]);
  assert.equal(importLocalTemplate(local, 'copia2', [custom]).entries[0].protocol, 'Etapas pessoais');
  const portable = importLocalTemplate(local,'copia3', []);
  assert.equal(portable.entries[0].exercise.name, custom.name);
  assert.equal(portable.entries[0].exercise.id, 'custom:copia3:0');
  assert.notEqual(portable.entries[0].exercise.id, custom.id);
  assert.ok(!local.includes(custom.id));
  assert.throws(() => exportSharedTemplate(mine));
});
