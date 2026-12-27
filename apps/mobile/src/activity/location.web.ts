import type { Fix } from './track';
export async function watch(fix: (p: Fix) => void, fail: (s: string) => void) {
  if (!navigator.geolocation || !window.isSecureContext)
    throw Error('O GPS requer conexão HTTPS e um navegador compatível.');
  const id = navigator.geolocation.watchPosition(
    ({ timestamp, coords: c }) =>
      fix({
        at: Math.round(timestamp),
        lat: c.latitude,
        lon: c.longitude,
        accuracy: c.accuracy,
        alt: c.altitude,
      }),
    (e) =>
      fail(
        e.code === 1
          ? 'Permita o acesso à localização para este site e retome.'
          : 'Sem sinal de GPS. Procure uma área aberta e retome.',
      ),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}
