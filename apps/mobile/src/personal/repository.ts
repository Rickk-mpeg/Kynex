import type { SQLiteDatabase } from 'expo-sqlite';
import { dayKey, shiftDay } from '../journey/dates.ts';
import { journeyRepository } from '../journey/model.ts';
import { detachPhoto } from '../photos/cleanup.ts';
import { repository, validTargets, type Template } from '../strength/model.ts';
import { photos } from '../photos/repository.ts';
import { changed } from '../data/trainingChanges.ts';
import type { Plan } from './profile.ts';

type Head = { id: string; name: string; active: number; revision: number; split: string };
export function plans(db: SQLiteDatabase, owner: string, uuid: () => string) {
  const strength = repository(db, owner),
    agenda = journeyRepository(db, owner);
  function list(): Plan[] {
    return db
      .getAllSync<Head>(
        'SELECT p.*,v.split FROM training_plans p JOIN training_plan_versions v USING(owner,id,revision) WHERE p.owner=? ORDER BY p.rowid DESC',
        owner,
      )
      .map((h) => ({
        ...h,
        active: !!h.active,
        sessions: db
          .getAllSync<{ weekday: number; payload: string }>(
            `
 SELECT s.weekday,r.payload FROM training_plan_sessions s JOIN strength_records r
 ON r.owner=s.owner AND r.kind='template' AND r.id=s.template AND r.revision=s.version
 WHERE s.owner=? AND s.id=? AND s.revision=? ORDER BY s.weekday`,
            owner,
            h.id,
            h.revision,
          )
          .map((x) => ({ day: x.weekday, template: JSON.parse(x.payload) as Template })),
      }));
  }
  function schedule(plan: Plan, now: number) {
    const today = dayKey(now);
    const existing = agenda.events().filter((e) => e.planId === plan.id && e.date >= today);
    const pinned = new Set(
      db
        .getAllSync<{ payload: string }>(
          "SELECT payload FROM strength_records WHERE owner=? AND kind IN ('active','history')",
          owner,
        )
        .map(({ payload }) => (JSON.parse(payload) as { eventId?: string }).eventId)
        .filter(Boolean),
    );
    const keep = new Set<string>();
    if (plan.active)
      for (const { day, template: t } of plan.sessions) {
        const offset = (day - ((new Date(now).getDay() + 6) % 7) + 7) % 7;
        for (let i = 0; i < 4; i++) {
          const date = shiftDay(today, offset + i * 7),
            id = 'plan:' + plan.id + ':' + t.id + ':' + date;
          if (
            pinned.has(id) ||
            db.getFirstSync(
              "SELECT 1 FROM journey_records WHERE owner=? AND kind='setting' AND id=?",
              owner,
              'omitted:' + id,
            )
          )
            continue;
          keep.add(id);
          const old = existing.find((e) => e.id === id);
          const event = {
            id,
            date,
            title: plan.name + ' · ' + t.name,
            kind: 'workout',
            templateId: t.id,
            planId: plan.id,
            planRevision: plan.revision,
            templateRevision: t.revision,
            createdDay: old?.createdDay ?? today,
            recurring: true,
          };
          db.runSync(
            "INSERT OR REPLACE INTO journey_records VALUES(?,'event',?,?)",
            owner,
            id,
            JSON.stringify(event),
          );
          if (!old) photos(db, owner).copy(t.id, id);
        }
      }
    // An automatic schedule change is not consent to delete a user-selected image.
    // Preserve custom links by stable occurrence ID for reactivation.
    for (const event of existing) {
      if (keep.has(event.id) || pinned.has(event.id)) continue;
      db.runSync(
        "DELETE FROM journey_records WHERE owner=? AND kind='event' AND id=?",
        owner,
        event.id,
      );
      if (event.templateId && agenda.photo(event.id) === agenda.photo(event.templateId))
        detachPhoto(db, owner, event.id);
    }
  }
  function save(draft: Plan, now = Date.now(), duplicate = false) {
    const original = draft.id && !duplicate ? list().find((p) => p.id === draft.id) : undefined;
    if (draft.id && !duplicate && (!original || original.revision !== draft.revision))
      throw Error('Plano alterado. Reabra antes de salvar.');
    const id = original?.id ?? uuid(),
      revision = (original?.revision ?? 0) + 1;
    if (
      !draft.name.trim() ||
      !draft.sessions.length ||
      new Set(draft.sessions.map((s) => s.day)).size !== draft.sessions.length ||
      draft.sessions.some(
        (s) =>
          !Number.isInteger(s.day) ||
          s.day < 0 ||
          s.day > 6 ||
          !s.template.name.trim() ||
          !s.template.entries.length ||
          !s.template.entries.every(validTargets),
      )
    )
      throw Error('Confira o nome, os dias e as fichas.');
    db.withTransactionSync(() => {
      const sessions = draft.sessions.map(({ day, template: t }) => {
        const prior = original?.sessions.find((s) => s.template.id === t.id)?.template;
        const template = {
          ...t,
          id: prior?.id ?? uuid(),
          revision: prior?.revision ?? 0,
          planId: id,
          planRevision: revision,
          planName: draft.name.trim(),
          archived: false,
        };
        strength.save(template);
        if (!prior && t.id) photos(db, owner).copy(t.id, template.id);
        template.revision++;
        db.runSync(
          'INSERT INTO training_plan_sessions VALUES(?,?,?,?,?,?)',
          owner,
          id,
          revision,
          day,
          template.id,
          template.revision,
        );
        return { day, template };
      });
      // Retire replaced sessions without erasing earlier revisions.
      for (const prior of original?.sessions ?? []) {
        if (!sessions.some((s) => s.template.id === prior.template.id))
          strength.save({ ...prior.template, archived: true });
      }
      const plan = {
        ...draft,
        name: draft.name.trim(),
        sessions,
        id,
        revision,
        active: duplicate ? false : draft.active,
      };
      db.runSync(
        'INSERT INTO training_plan_versions VALUES(?,?,?,?)',
        owner,
        id,
        revision,
        plan.split,
      );
      db.runSync(
        'INSERT OR REPLACE INTO training_plans VALUES(?,?,?,?,?)',
        owner,
        id,
        plan.name,
        Number(plan.active),
        revision,
      );
      schedule(plan, now);
    });
    changed(owner);
    return id;
  }
  function activate(id: string, active: boolean, exclusive = false, now = Date.now()) {
    const all = list();
    if (!all.some((p) => p.id === id)) throw Error('Plano indisponível.');
    db.withTransactionSync(() => {
      for (const p of all) {
        if (p.id !== id && (!exclusive || !p.active)) continue;
        const enabled = p.id === id && active;
        db.runSync(
          'UPDATE training_plans SET active=? WHERE owner=? AND id=?',
          Number(enabled),
          owner,
          p.id,
        );
        schedule({ ...p, active: enabled }, now);
      }
    });
    changed(owner);
  }
  return {
    list,
    save,
    activate,
    duplicate: (p: Plan) => save({ ...p, name: p.name + ' (cópia)' }, Date.now(), true),
  };
}

export function labels(db: SQLiteDatabase, owner: string) {
  return new Map(
    db
      .getAllSync<{ id: string; name: string; active: number }>(
        'SELECT id,name,active FROM training_plans WHERE owner=?',
        owner,
      )
      .map((p) => [p.id, p.name + (p.active ? ' · Ativo' : ' · Inativo')]),
  );
}
