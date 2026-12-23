import type { Workout } from './model';
export type RestState = {
  startedAt: number | null;
  durationMs: number;
  pausedRemainingMs: number | null;
  status: 'idle' | 'running' | 'paused' | 'completed';
  completionId: string | null;
};
export const idle = (): RestState => ({
  startedAt: null,
  durationMs: 0,
  pausedRemainingMs: null,
  status: 'idle',
  completionId: null,
});
export function duration(value?: string) {
  const n = Number(String(value ?? '').trim() || 60);
  return Number.isFinite(n) && n >= 0 ? n * 1000 : 60000;
}
export function restoreTimer(w: Workout): Workout {
  if (w.paused !== null || w.ended !== null) return reset(w);
  if (w.timer || !w.restUntil) return w;
  const at = w.lastCompletion?.at;
  // A deadline alone is sufficient to recover a legacy rest without inventing a set time.
  return {
    ...w,
    timer: {
      startedAt: at ?? null,
      durationMs: at == null ? 0 : Math.max(0, w.restUntil - at),
      pausedRemainingMs: null,
      status:
        w.restAlert?.mode === 'direct' && w.restAlert.status === 'claimed'
          ? 'completed'
          : 'running',
      completionId: w.restAlert?.id ?? null,
    },
  };
}
export function reset(w: Workout): Workout {
  return { ...w, timer: idle(), restUntil: null, restAlert: undefined };
}
export function deadline(w: Workout) {
  const t = w.timer;
  if (t && (t.status === 'idle' || t.status === 'paused')) return null;
  return t?.startedAt != null ? t.startedAt + t.durationMs : w.restUntil;
}
export function remaining(w: Workout, now: number) {
  if (w.paused !== null || w.ended !== null) return 0;
  const t = w.timer;
  if (t?.status === 'paused') return t.pausedRemainingMs ?? 0;
  if (t?.status === 'completed') return 0;
  return Math.max(0, (deadline(w) ?? 0) - now);
}
export function runRest(w: Workout, now: number, ms: number, id: string): Workout {
  if (w.ended !== null || w.paused !== null) return w;
  if (!Number.isFinite(ms) || ms <= 0) return reset(w);
  return {
    ...w,
    restUntil: now + ms,
    timer: {
      status: 'running',
      startedAt: now,
      durationMs: ms,
      pausedRemainingMs: null,
      completionId: id,
    },
    restAlert: { id, mode: w.backgroundAlerts ? 'system' : 'direct', status: 'pending' },
  };
}
export type Control = 'start' | 'pause' | 'resume' | 'skip' | '+' | '-';
export function control(w: Workout, action: Control, now: number, id: string): Workout {
  if (w.paused !== null || w.ended !== null) return w;
  const ms = remaining(w, now),
    frozen = w.timer?.status === 'paused';
  if (action === 'skip') return reset(w);
  if (action === 'start')
    return ms ? w : runRest(w, now, duration(w.entries.find((e) => !e.closed)?.rest) || 60000, id);
  if (!ms) return w;
  if (action === 'resume') return frozen ? runRest(w, now, ms, id) : w;
  if (action === 'pause' && frozen) return w;
  const next = Math.max(0, ms + (action === '+' ? 15000 : action === '-' ? -15000 : 0));
  if (next === 0 && !frozen) {
    const ending = runRest(w, now - 1, 1, id);
    return { ...ending, restAlert: { id, status: 'pending', mode: 'direct' } };
  }
  if ((frozen || action === 'pause') && next > 0)
    return {
      ...reset(w),
      timer: {
        ...idle(),
        status: 'paused',
        durationMs: w.timer?.durationMs ?? ms,
        pausedRemainingMs: next,
        completionId: id,
      },
    };
  return runRest(w, now, next, id);
}
