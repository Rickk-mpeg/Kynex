import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import database from './database.cjs';
import { migrate, localStore } from '../src/data/local.ts';
import {
  choosePrimary,
  blankProfile,
  validate,
  profile,
  objectives,
  levels,
  weekdays,
  groups,
} from '../src/personal/profile.ts';
import { metadata, movements } from '../src/personal/metadata.ts';
import { plans } from '../src/personal/repository.ts';
import {
  replaceExercise,
  analyze,
  compatible,
  generate,
  splitFor,
  minutes,
} from '../src/personal/generator.ts';
import { catalog, isManualCatalogExercise } from '../src/strength/catalog.ts';
import {
  repository,
  start,
  completeNext,
  clearRest,
  closeExercise,
} from '../src/strength/model.ts';
import { journeyRepository } from '../src/journey/model.ts';
import { streakStore } from '../src/journey/streak.ts';
import { recovery } from '../src/journey/recovery.ts';
import { musclesFor, regions } from '../src/journey/muscles.ts';
import { photos } from '../src/photos/repository.ts';

const p = {
  ...blankProfile(),
  primary: objectives[0],
  level: levels[0],
  gear: ['Academia completa'],
  minutes: 45,
  days: ['Segunda', 'Quarta', 'Sexta'],
};
const setup = () => {
  const db = database();
  migrate(db);
  let n = 0;
  const uuid = () => String(++n);
  return {
    db,
    uuid,
    r: plans(db, 'a', uuid),
    s: repository(db, 'a'),
    j: journeyRepository(db, 'a'),
  };
};
test('profile creation, optional fields, editing and owner isolation', () => {
  const { db } = setup(),
    a = profile(db, 'a');
  assert.ok(validate(a.read()));
  a.save(p);
  assert.equal(validate(a.read()), '');
  a.save({ ...a.read(), minutes: 60 });
  assert.equal(profile(db, 'a').read().minutes, 60);
  assert.deepEqual(profile(db, 'b').read(), blankProfile());
  assert.throws(() => generate({ ...p, gear: [] }, []));
  assert.throws(() => generate({ ...p, minutes: 0 }, []));
});
test('all catalog exercises have movement and muscle; curated Personal entries are verified', () => {
  assert.equal(catalog.filter(e => !isManualCatalogExercise(e.id)).length, 43);
  for (const e of catalog) {
    const m = metadata(e);
    if (isManualCatalogExercise(e.id)) {
      assert.ok(movements.includes(m.pattern), e.name);
      assert.ok(regions.includes(musclesFor(e).primary), e.name);
      assert.ok(groups.includes(m.group) || regions.includes(m.group), e.name);
      assert.ok(m.variations.every(id => catalog.some(x => x.id === id)));
      assert.equal(m.verified, false, e.name);
      assert.equal(compatible(e, p), false, e.name);
      continue;
    }
    assert.ok(m.verified, e.name);
    assert.ok(groups.includes(m.group));
    assert.ok(m.pattern);
    assert.ok(m.variations.every((id) => catalog.some((x) => x.id === id)));
  }
});
for (const primary of objectives)
  test(primary + ' · deterministic across experience, time and days', () => {
    for (const level of levels)
      for (const count of [1, 2, 3, 4, 5, 6, 7])
        for (const time of [30, 45, 60, 90]) {
          const pref = { ...p, level, primary, minutes: time, days: weekdays.slice(0, count) };
          const x = generate(pref, []);
          assert.deepEqual(x, generate({ ...pref, days: pref.days.slice().reverse() }, []));
          assert.equal(x.plan.sessions.length, count);
          for (const { template: t } of x.plan.sessions) {
            assert.ok(minutes(t.entries) <= time);
            assert.ok(t.entries.length > 0);
            assert.equal(new Set(t.entries.map((e) => e.exercise.id)).size, t.entries.length);
            assert.ok(t.entries.every(e => !isManualCatalogExercise(e.exercise.id)));
            assert.ok(t.entries.every((e) => compatible(e.exercise, pref)));
          }
        }
  });
test('split, priorities, exclusions, equipment and conservative restrictions', () => {
  assert.equal(splitFor(p), 'Corpo inteiro');
  assert.equal(splitFor({ ...p, days: weekdays.slice(0, 4) }), 'Superior / Inferior');
  assert.equal(splitFor({ ...p, level: 'Avançado' }), 'Empurrar / Puxar / Pernas');
  const pref = { ...p, gear: ['Peso corporal'], priorities: ['Peito'], favorites: ['Pushups'] };
  assert.equal(generate(pref, []).plan.sessions[0].template.entries[0].exercise.id, 'Pushups');
  const limited = { ...pref, blocked: ['Empurrar na horizontal'], avoid: ['Glute_Kickback'] };
  for (const s of generate(limited, []).plan.sessions)
    for (const e of s.template.entries) {
      assert.equal(e.exercise.equipment, 'Peso corporal');
      assert.ok(!['Pushups', 'Glute_Kickback'].includes(e.exercise.id));
    }
  assert.throws(() => generate({ ...pref, notes: 'Review' }, []));
  assert.equal(compatible({ ...catalog[0], id: 'unclassified' }, p), false);
  assert.ok(generate({ ...p, gear: ['Faixa'] }, []).warnings.length);
  assert.equal(compatible(catalog[1], { ...p, gear: ['Halteres'] }), false);
});
test('analysis and replacement never mutate source template', () => {
  const t = generate(p, []).plan.sessions[0].template;
  const original = structuredClone(t),
    e = catalog.find((e) => !t.entries.some((l) => l.exercise.id === e.id));
  const other = replaceExercise(t, 0, e);
  assert.equal(other.entries[0].exercise.id, e.id);
  assert.deepEqual(t, original);
  assert.throws(() => replaceExercise(t, 0, t.entries[1].exercise));
  const messages = analyze(
    { ...t, entries: [...t.entries, t.entries[0]] },
    { ...p, gear: ['Faixa'], minutes: 10, priorities: ['Panturrilhas'] },
  );
  assert.ok(messages.some((m) => m.includes('Tempo')));
  assert.ok(messages.some((m) => m.includes('Repetido')));
  assert.ok(messages.some((m) => m.includes('restrições')));
});
test('multiple plans, calendar, immutable revisions, photos, execution, muscle map and XP', () => {
  const { db, uuid, r, s, j } = setup();
  const now = +new Date(2026, 11, 21, 10);
  const draft = generate(p, []).plan;
  const id = r.save(draft, now);
  assert.equal(j.events().length, 0);
  assert.equal(s.active(), undefined);
  assert.deepEqual(j.xp(), []);
  const first = r.list()[0];
  photos(db, 'a').replace(first.sessions[0].template.id, { id: 'old', path: 'private' });
  const second = r.duplicate(first);
  assert.equal(r.list().length, 2);
  assert.equal(r.list()[0].active, false);
  assert.equal(photos(db, 'a').uri(r.list()[0].sessions[0].template.id), undefined);
  r.activate(id, true, false, now);
  r.activate(second, true, false, now);
  assert.equal(j.events().length, 24);
  r.activate(id, true, true, now);
  assert.equal(j.events().length, 12);
  assert.equal(r.list().filter((p) => p.active).length, 1);
  j.saveEvent({ id: 'manual', kind: 'workout', title: 'M', date: '2026-12-21' }, now);
  const t = first.sessions[0].template;
  const w = start('session', t, now);
  s.begin(w);
  const active = r.list().find((x) => x.id === id);
  r.save({ ...active, name: 'Edited' }, now);
  assert.throws(() => r.save(active, now));
  assert.ok(
    j
      .events()
      .filter((e) => e.planId)
      .every((e) => e.planRevision === 2),
  );
  assert.equal(s.active().planRevision, 1);
  let clock = now;
  for (let i = 0; i < t.entries.length; i++) {
    clock += 1000;
    s.change(w.id, (c) => clearRest(completeNext(c, i, 0, clock, uuid())));
    s.change(w.id, (c) => closeExercise(c, i, '', clock));
  }
  const result = s.finish(w, clock);
  assert.equal(result.planId, id);
  assert.equal(result.planRevision, 1);
  assert.equal(photos(db, 'a').uri(result.id), undefined);
  assert.equal(repository(db, 'a').read().history[0].revision, 1);
  assert.equal(streakStore(db, 'a').read(clock).count, 1);
  assert.equal(j.xp().length, 2);
  assert.ok(Object.values(recovery([result], clock)).some((x) => x.hits.length));
  const restarted = plans(db, 'a', uuid);
  assert.equal(restarted.list().find((x) => x.id === id).name, 'Edited');
  assert.equal(plans(db, 'b', uuid).list().length, 0);
  r.activate(id, false, false, now);
  assert.equal(j.events().length, 1);
  localStore(db).clear('a', true);
  assert.equal(r.list().length, 0);
});
test('uncommitted template and schedule roll back on a failed plan write', () => {
  const { db, r, s, j } = setup();
  db.execSync(
    "CREATE TRIGGER stop BEFORE INSERT ON training_plan_versions BEGIN SELECT RAISE(ABORT,'stop'); END",
  );
  assert.throws(() => r.save({ ...generate(p, []).plan, active: true }));
  assert.equal(r.list().length, 0);
  assert.equal(s.read().templates.length, 0);
  assert.equal(j.events().length, 0);
});
test('Agenda opens the scheduled version and keeps the event photo through execution', () => {
  const { db, s, j, r } = setup();
  const now = +new Date(2026, 11, 21, 10);
  const id = r.save({ ...generate(p, []).plan, active: true }, now);
  const e = j.events()[0],
    t = s.scheduled(e.id);
  photos(db, 'a').replace(e.id, { id: 'photo', path: 'event-private' });
  assert.equal(t.planId, id);
  assert.equal(t.revision, 1);
  s.begin({ ...start('session', t, now), eventId: e.id });
  assert.equal(photos(db, 'a').uri('session'), 'event-private');
  r.activate(id, false, false, now);
  r.activate(id, true, false, now);
  assert.equal(photos(db, 'a').uri(e.id), 'event-private');
  assert.equal(s.active().eventId, e.id);
});

test('offline file-backed database close and reopen preserves photos, preferences, plans and rest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kynex-'));
  const path = join(dir, 'synthetic.sqlite');
  let db = database(path);
  let n = 0;
  try {
    const uuid = () => String(++n);
    migrate(db);
    profile(db, 'a').save(p);
    const store = plans(db, 'a', uuid);
    store.save({ ...generate(p, []).plan, active: true });
    const t = store.list()[0].sessions[0].template;
    const repo = repository(db, 'a');
    photos(db, 'a').replace(t.id, { id: 'sample', path: 'synthetic' });
    repo.begin(start('w', t, 0));
    repo.change('w', (w) => completeNext(w, 0, 0, 1000, 'rest'));
    db.close();
    db = database(path);
    migrate(db);
    assert.deepEqual(profile(db, 'a').read(), p);
    assert.equal(plans(db, 'a', uuid).list()[0].active, true);
    assert.equal(repository(db, 'a').active().timer.startedAt, 1000);
    assert.equal(photos(db, 'a').uri('w'), undefined);
    assert.equal(photos(db, 'a').uri(t.id), 'synthetic');
    assert.equal(journeyRepository(db, 'a').events().length, 12);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('editing a plan preserves an opened occurrence and a manual omission', () => {
  const { r, s, j, db } = setup();
  const now = +new Date(2026, 11, 21, 10);
  const id = r.save({ ...generate(p, []).plan, active: true }, now);
  const [first, second] = j.events().sort((a, b) => a.date.localeCompare(b.date));
  j.deleteEvent(second.id);
  s.begin({ ...start('session', s.scheduled(first.id), now), eventId: first.id });
  const previous = r.list()[0];
  r.save({ ...previous, name: 'Revised' }, now);
  assert.equal(s.scheduled(first.id).planRevision, 1);
  assert.equal(s.active().planRevision, 1);
  assert.equal(s.scheduled(second.id), undefined);
  assert.equal(j.events().length, 11);
  assert.equal(j.events().filter((e) => e.planRevision === 2).length, 10);
  r.activate(id, false, false, now);
  assert.deepEqual(j.events(), [first]);
  assert.equal(plans(db, 'b', () => 'x').list().length, 0);
});

test('deactivation preserves a custom photo for the exact scheduled occurrence', () => {
  const { db, r, j } = setup();
  const now = +new Date(2026, 11, 21, 10);
  const id = r.save({ ...generate(p, []).plan, active: true }, now);
  const event = j.events()[0];
  photos(db, 'a').replace(event.id, { id: 'photo', path: 'private:custom' });
  r.activate(id, false, false, now);
  assert.equal(j.events().length, 0);
  r.activate(id, true, false, now);
  assert.equal(j.photo(event.id), 'private:custom');
  assert.equal(j.photo(event.templateId), undefined);
});

test('profile rules explain choices, enforce exclusions and respect minimum time', () => {
  assert.throws(() => generate({ ...p, gear: ['?'] }, []));
  const prof = { ...p, secondary: ['Força', 'Manutenção'], favorites: ['Pushups'] };
  const result = generate(prof, []);
  assert.deepEqual(result, generate({ ...prof, secondary: ['Manutenção', 'Força', 'Força'] }, []));
  assert.ok(result.reasons.some((r) => r.includes('objetivo secundário · Força')));
  assert.ok(result.reasons.some((r) => r.includes('45 min')));
  const limited = generate({ ...prof, blocked: ['Empurrar na horizontal'] }, []);
  assert.ok(
    limited.plan.sessions.every((s) =>
      s.template.entries.every((e) => e.exercise.id !== 'Pushups'),
    ),
  );
  assert.equal(minutes([{ sets: '', minimum: '6', rest: '60' }]), 13);
});

test('listing plans reads only the current versions in one query for any plan count', () => {
  const { db, r } = setup();
  const draft = generate(p, []).plan;
  const ids = Array.from({ length: 12 }, (_, i) => r.save({ ...draft, name: 'Plan ' + i }));
  const original = r.list()[0];
  r.save({
    ...original,
    name: 'New',
    sessions: original.sessions.map((s) => ({
      ...s,
      template: { ...s.template, name: 'Revised ' + s.day },
    })),
  });
  const getAll = db.getAllSync;
  let reads = 0;
  db.getAllSync = (...args) => {
    reads++;
    return getAll(...args);
  };
  const result = r.list();
  assert.equal(reads, 1);
  assert.deepEqual(
    result.map((x) => x.id),
    ids.reverse(),
  );
  assert.equal(result[0].revision, 2);
  assert.deepEqual(
    result[0].sessions.map((s) => s.day),
    [0, 2, 4],
  );
  assert.ok(result[0].sessions.every((s) => s.template.name === 'Revised ' + s.day));
  assert.ok(result.slice(1).every((x) => x.sessions.length === 3 && x.revision === 1));
});

test('perfil incompleto só como rascunho, promoção preserva os outros objetivos', () => {
  const { db } = setup(),
    store = profile(db, 'a');
  assert.equal(blankProfile().minutes, 60);
  assert.throws(() => store.save(blankProfile()));
  store.save(blankProfile(), true);
  assert.ok(validate(store.read()));
  const updated = choosePrimary({ ...p, secondary: ['Força', 'Manutenção'] }, 'Força');
  assert.deepEqual(updated.secondary, ['Hipertrofia', 'Manutenção']);
  assert.deepEqual(choosePrimary(updated, 'Condicionamento físico').secondary, updated.secondary);
});

test('mover uma ocorrência mantém a identidade após edição e renovação', () => {
  const { r, j } = setup(),
    now = +new Date(2026, 11, 21, 10);
  r.save({ ...generate({ ...p, days: ['Segunda'] }, []).plan, active: true }, now);
  const e = j.events().find((e) => e.date === '2026-12-21');
  j.move(e.id, '2026-12-23', now);
  r.save({ ...r.list()[0], name: 'Versão nova' }, now);
  assert.equal(j.events().length, 4);
  r.extend(now + 86400000);
  const moved = j.events().filter((x) => x.id === e.id);
  assert.equal(moved.length, 1);
  assert.equal(moved[0].date, '2026-12-23');
  assert.equal(moved[0].planRevision, 2);
  assert.throws(() => j.move(e.id, '2026-12-28', now));
});
