import type { NotificationSettings } from './types';

let permissionAsked = false;

/** Race a promise against a timeout so a stuck native/permission call can
 *  never block the UI flow that awaits it. */
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export async function ensureNotificationPermission(
  settings: NotificationSettings,
): Promise<boolean> {
  if (!settings.enabled) return false;

  const native = await withTimeout(
    (async () => {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return true;
      if (status.display === 'denied') return false;
      const req = await LocalNotifications.requestPermissions();
      return req.display === 'granted';
    })(),
    2500,
    null as boolean | null,
  );
  if (native !== null) return native;

  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  if (permissionAsked) return false;
  permissionAsked = true;
  const result = await withTimeout(
    Notification.requestPermission(),
    2500,
    'denied' as NotificationPermission,
  );
  return result === 'granted';
}

export async function sendNotification(
  title: string,
  body: string,
  settings: NotificationSettings,
): Promise<void> {
  if (!settings.enabled) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') return;

  const delivered = await withTimeout(
    (async () => {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const status = await LocalNotifications.checkPermissions();
      if (status.display !== 'granted') return false;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Math.random() * 100000) + 1,
            title,
            body: body.slice(0, 200),
            sound: settings.sound ? 'default' : undefined,
            smallIcon: 'ic_stat_zuzo',
            iconColor: '#c96442',
          },
        ],
      });
      return true;
    })(),
    2500,
    false,
  );
  if (delivered) return;

  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      // eslint-disable-next-line no-new
      new Notification(title, {
        body: body.slice(0, 200),
        silent: !settings.sound,
        icon: '/logo-192.png',
      });
    }
  } catch {
    /* notifications unavailable — silently ignore */
  }
}
