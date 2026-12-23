const listeners = new Set<(owner: string) => void>();
export function subscribeTraining(fn: (owner: string) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function changed(owner: string) {
  for (const fn of listeners) fn(owner);
}
