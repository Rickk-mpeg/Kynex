import type { Fix } from './track';
export async function watch(fix: (p: Fix) => void, fail: (s: string) => void) {
  const gps = await import('expo-location');
  if (!(await gps.requestForegroundPermissionsAsync()).granted)
    throw Error('Permita a localização nas configurações do aparelho.');
  if (!(await gps.hasServicesEnabledAsync())) throw Error('Ative a localização do aparelho.');
  const sub = await gps.watchPositionAsync(
    { accuracy: gps.Accuracy.High, distanceInterval: 2, timeInterval: 3000 },
    ({ timestamp, coords: c }) =>
      fix({
        at: timestamp,
        lat: c.latitude,
        lon: c.longitude,
        alt: c.altitude,
        accuracy: c.accuracy ?? Infinity,
      }),
    () => fail('Sinal indisponível. Confira a localização e retome.'),
  );
  return () => sub.remove();
}
