export const sports = ['Corrida', 'Caminhada', 'Pedal'] as const;
export type Sport = (typeof sports)[number];
export type Fix = {
  lat: number;
  lon: number;
  at: number;
  accuracy: number;
  alt: number | null;
  split?: boolean;
};
export type Track = {
  id: string;
  sport: Sport;
  started: number;
  since: number | null;
  elapsed: number;
  last: number;
  status: 'recording' | 'paused' | 'review';
  points: Fix[];
  meters: number;
  climb: number;
  speed: number | null;
  notes: string;
  ended: number | null;
  split: boolean;
};
export function begin(id: string, sport: Sport, now: number): Track {
  return {
    id,
    sport,
    started: now,
    since: now,
    elapsed: 0,
    last: now,
    status: 'recording',
    points: [],
    meters: 0,
    climb: 0,
    speed: null,
    notes: '',
    ended: null,
    split: true,
  };
}
export function elapsed(t: Track, now: number) {
  return t.elapsed + (t.since === null ? 0 : Math.max(0, now - t.since));
}
export function transition(t: Track, status: Track['status'], now: number): Track {
  if (status === t.status || now < t.last) return t;
  return {
    ...t,
    status,
    elapsed: elapsed(t, now),
    since: status === 'recording' ? now : null,
    split: true,
    last: now,
    speed: null,
    ended: status === 'review' ? now : null,
  };
}
export function distance(a: Fix, b: Fix) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function sample(t: Track, p: Fix): Track {
  if (
    t.since === null ||
    p.at < t.last ||
    ![p.at, p.lat, p.lon, p.accuracy].every(Number.isFinite) ||
    Math.abs(p.lat) > 90 ||
    Math.abs(p.lon) > 180 ||
    p.accuracy <= 0 ||
    p.accuracy > 40
  )
    return t;
  const prev = t.points.at(-1),
    dt = prev ? (p.at - prev.at) / 1000 : 0;
  if (prev && dt <= 0) return t;
  const split = t.split || !prev || dt > 30;
  const d = split ? 0 : distance(prev, p);
  if (
    !split &&
    (d < Math.max(3, Math.min(p.accuracy, prev.accuracy) * 0.55) ||
      d / dt > (t.sport === 'Pedal' ? 35 : 13))
  )
    return t;
  const alt = Number.isFinite(p.alt) ? p.alt : null;
  const gain = !split && prev.alt !== null && alt !== null ? alt - prev.alt : 0;
  return {
    ...t,
    last: p.at,
    split: false,
    speed: split ? null : d / dt,
    meters: t.meters + d,
    climb: t.climb + (gain >= 2 && gain <= d ? gain : 0),
    points: [...t.points, { ...p, alt, split }],
  };
}
export function eligible(elapsed: number, meters: number, pointCount: number) {
  return elapsed >= 60000 && meters >= 50 && pointCount >= 2;
}
export function qualifies(t: Track) {
  return (
    t.status === 'review' && t.ended !== null && eligible(t.elapsed, t.meters, t.points.length)
  );
}
export function rate(sport: Sport, mps: number | null) {
  if (!mps || mps <= 0 || !Number.isFinite(mps)) return '—';
  if (sport === 'Pedal') return (mps * 3.6).toFixed(1) + ' km/h';
  const seconds = Math.round(1000 / mps);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + ' min/km';
}
