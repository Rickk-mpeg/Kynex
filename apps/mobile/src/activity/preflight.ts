import type { Fix } from './track';

type Watch = (
  fix: (p: Fix) => void,
  fail: (message: string) => void,
  active: () => boolean,
) => Promise<() => void>;

// The first usable position opens a segment. Keep the same observer for the recording.
export function acquire(
  watch: Watch,
  onFix: (p: Fix, initial: boolean) => void,
  signal: (text: string) => void,
  fail: (message: string) => void,
  timeout = 25000,
) {
  let live = true;
  let initial = true;
  let stop: (() => void) | undefined;
  const started = Date.now();
  const timer = setTimeout(() => error('Tempo esgotado. Confira o GPS e procure uma área aberta.'), timeout);
  function cancel() {
    if (!live) return;
    live = false;
    clearTimeout(timer);
    stop?.();
  }
  function error(message: string) {
    if (!live) return;
    cancel();
    fail(message);
  }
  function receive(p: Fix) {
    if (!live) return;
    if (!Number.isSafeInteger(p.at) || p.at < started || p.at > Date.now() ||
        !Number.isFinite(p.lat) || !Number.isFinite(p.lon) ||
        Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) {
      signal('Aguardando uma posição atualizada.');
      return;
    }
    if (!Number.isFinite(p.accuracy) || p.accuracy <= 0 || p.accuracy > 40) {
      signal('Sinal fraco · procure uma área aberta. Ponto ignorado.');
      return;
    }
    clearTimeout(timer);
    signal('Precisão GPS · ±' + Math.ceil(p.accuracy) + ' m');
    onFix(p, initial);
    initial = false;
  }
  signal('Verificando a localização e buscando sinal de GPS…');
  watch(receive, error, () => live)
    .then((remove) => {
      if (live) stop = remove;
      else remove();
    })
    .catch((reason) => error(reason?.message || 'GPS indisponível.'));
  return cancel;
}
