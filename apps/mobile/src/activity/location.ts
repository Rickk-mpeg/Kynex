import type { Fix } from './track';
export async function watch(fix: (p: Fix) => void, fail: (s: string) => void, active = () => true) {
  const gps = await import('expo-location');
  const current = await gps.getForegroundPermissionsAsync();
  if (!active()) return () => {};
  if (!current.granted && (!current.canAskAgain || !(await gps.requestForegroundPermissionsAsync()).granted))
    throw Error('Permita a localização nas configurações do aparelho.');
  if (!(await gps.hasServicesEnabledAsync())) throw Error('Ative a localização do aparelho.');
  if (!active()) return () => {};
  const sub = await gps.watchPositionAsync(
    { accuracy: gps.Accuracy.High, distanceInterval: 2, timeInterval: 3000 },
    ({ timestamp, coords: c }) =>
      fix({
        at: Math.round(timestamp),
        lat: c.latitude,
        lon: c.longitude,
        alt: c.altitude,
        accuracy: c.accuracy ?? Infinity,
      }),
    () => fail('Sinal indisponível. Confira a localização e retome.'),
  );
  return () => sub.remove();
}
