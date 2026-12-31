type Row = Record<string, string | number | null>;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Conteúdo incompatível');
}
function day(s: unknown) {
  check(typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && s >= '1900-01-01');
  check(new Date(s).toISOString().slice(0, 10) === s);
}
function object(raw: unknown) {
  const data: unknown = JSON.parse(String(raw));
  check(data && typeof data === 'object' && !Array.isArray(data));
  return data as Record<string, unknown>;
}
function named(item: unknown, id?: unknown) {
  check(item && typeof item === 'object' && 'id' in item && 'name' in item);
  check(typeof item.id === 'string' && item.id && (!id || item.id === id));
  check(typeof item.name === 'string' && item.name.trim());
}
function photo(path: unknown) {
  check(typeof path === 'string' && /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(path));
}
export function checkBackupRow(entity: string, body: Row) {
  for (const field of ['day', 'since', 'created', 'localDay', 'freezeStart', 'completed'])
    if (body[field] != null) day(body[field]);
  if (entity === 'photo_assets') photo(body.path);
  if (entity === 'journey_records') {
    if (String(body.id).startsWith('photo:')) photo(body.payload);
    else if (body.kind !== 'setting') {
      const value = object(body.payload);
      if (value.id != null) check(value.id === body.id);
      if (value.date != null) day(value.date);
      if (value.createdDay != null) day(value.createdDay);
    }
  }
  if (entity === 'strength_records') {
    const data = object(body.payload);
    named(data, body.id);
    if (body.kind === 'exercise') return;
    check(data.note === undefined || (typeof data.note === 'string' && data.note.length <= 1000));
    check(Array.isArray(data.entries) && data.entries.length);
    for (const entry of data.entries) {
      named(entry.exercise);
      check(entry.note === undefined || (typeof entry.note === 'string' && entry.note.length <= 1000));
      check(typeof entry.sets === 'string' && /^(?:\d{1,2})?$/.test(entry.sets));
      if (body.kind === 'template') continue;
      check(Array.isArray(entry.logs));
      for (const log of entry.logs) {
        check(typeof log.done === 'boolean' && typeof log.load === 'string');
        check(typeof log.reps === 'string');
      }
    }
    if (body.kind === 'history') {
      check(typeof data.started === 'number' && typeof data.ended === 'number');
      check(data.started <= data.ended && data.ended <= Date.now() + 300000);
      if (data.localDate != null) day(data.localDate);
    }
  }
  if (entity === 'tracks') {
    const t = object(body.summary);
    check(t.id === body.id && !('points' in t || 'route' in t));
    check(['Corrida', 'Caminhada', 'Pedal'].includes(String(t.sport)));
    check(typeof t.elapsed === 'number' && t.elapsed >= 0);
    check(typeof t.meters === 'number' && t.meters >= 0);
    if (body.day != null) {
      check(typeof t.started === 'number' && typeof t.ended === 'number');
      check(t.started <= t.ended && t.ended <= Date.now() + 300000);
    }
  }
  if (entity === 'routes') {
    const points = JSON.parse(String(body.route));
    check(Array.isArray(points));
    for (const p of points)
      check(Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
        Number.isFinite(p.lon) && Math.abs(p.lon) <= 180 && Number.isFinite(p.at));
  }
  if (entity === 'training_profiles') {
    const preferences = object(body.payload);
    for (const key of ['secondary', 'priorities', 'gear', 'favorites', 'days',
      'avoid', 'categories', 'blocked', 'modalities']) {
      const value = preferences[key];
      if (value !== undefined) check(Array.isArray(value) && value.every(x => typeof x === 'string'));
    }
  }
  if (entity === 'weekly_rules') {
    const days = JSON.parse(String(body.days));
    check(Array.isArray(days) && days.length <= 2);
    for (const d of days) check(Number.isInteger(d) && d >= 1 && d <= 5);
  }
  if (entity === 'continuity_days' || entity === 'xp_transactions' || entity === 'wallet_entries') {
    const n = body.count ?? body.amount ?? body.delta;
    check(typeof n === 'number' && Number.isSafeInteger(n) && Math.abs(n) < 1000000);
  }
}
