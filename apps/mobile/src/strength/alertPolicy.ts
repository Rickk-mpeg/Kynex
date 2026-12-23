// Separate requests, including when either device capability is unavailable.
export async function signalRest(vibrate: () => void, sound: () => Promise<void>) {
  try {
    vibrate();
  } catch {
    /* The device may have no vibrator. */
  }
  try {
    await sound();
  } catch {
    /* Audio may be unavailable. */
  }
}
