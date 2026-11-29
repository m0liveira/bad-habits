import * as Notifications from 'expo-notifications';
import { ensureReminderChannel } from './channel';

const isGranted = (p: Notifications.NotificationPermissionsStatus): boolean =>
  p.granted || p.status === Notifications.PermissionStatus.GRANTED;

/** True when notifications may be shown, without asking. */
export async function hasNotificationPermission(): Promise<boolean> {
  try {
    return isGranted(await Notifications.getPermissionsAsync());
  } catch {
    return false;
  }
}

/** Asks for permission (Android 13+ POST_NOTIFICATIONS) unless it is already settled. */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    await ensureReminderChannel();
    const current = await Notifications.getPermissionsAsync();
    if (isGranted(current)) return true;
    if (current.canAskAgain === false) return false;
    return isGranted(await Notifications.requestPermissionsAsync());
  } catch {
    return false;
  }
}
