import { requestBackgroundAlerts } from '../strength/restAlerts';

export type Permission = 'location' | 'notifications';
export type State = 'granted' | 'denied' | 'prompt' | 'unknown' | 'unsupported' | 'install';

export async function permission(kind: Permission, request = false): Promise<State> {
  try {
    if (kind === 'notifications' && request) await requestBackgroundAlerts();
    const result = kind === 'notifications'
      ? await (await import('expo-notifications')).getPermissionsAsync()
      : request
        ? await (await import('expo-location')).requestForegroundPermissionsAsync()
        : await (await import('expo-location')).getForegroundPermissionsAsync();
    if (result.granted) return 'granted';
    return result.canAskAgain ? 'prompt' : 'denied';
  } catch {
    return 'unsupported';
  }
}
