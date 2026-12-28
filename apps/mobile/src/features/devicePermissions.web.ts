import type { Permission, State } from './devicePermissions.ts';

export async function permission(
  kind: Permission,
  request = false,
  browser: Window & typeof globalThis = window,
): Promise<State> {
  if (!browser.isSecureContext) return 'unsupported';
  const nav = browser.navigator;
  if (kind === 'notifications') {
    const ios = /iPhone|iPad|iPod/.test(nav.userAgent) ||
      (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
    if (ios && !(nav as Navigator & { standalone?: boolean }).standalone &&
        !browser.matchMedia?.('(display-mode: standalone)').matches) return 'install';
    const api = browser.Notification;
    if (!api?.requestPermission || !nav.serviceWorker ||
        !browser.ServiceWorkerRegistration?.prototype.showNotification) return 'unsupported';
    // Keep the native request in the click handler, before any asynchronous work.
    const state = request && api.permission === 'default'
      ? await api.requestPermission()
      : api.permission;
    return state === 'default' ? 'prompt' : state;
  }
  if (!nav.geolocation?.watchPosition || !nav.geolocation.getCurrentPosition) return 'unsupported';
  if (request) {
    // This single fix is discarded. No watcher or route is created during onboarding.
    return new Promise<State>((resolve) =>
      nav.geolocation.getCurrentPosition(
        () => resolve('granted'),
        (error) => resolve(error.code === 1 ? 'denied' : 'unknown'),
        { maximumAge: 0, timeout: 12000 },
      ),
    );
  }
  try {
    return (await nav.permissions.query({ name: 'geolocation' })).state;
  } catch {
    // Some browsers implement geolocation without Permissions.query.
    return 'unknown';
  }
}
