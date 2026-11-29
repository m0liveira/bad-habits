import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { t } from 'i18next';

export const CHANNEL_ID = 'reminders';

let channel: Promise<void> | null = null;

/**
 * Creates the Android channel every notification is posted on, once per app run. Android 13+
 * also needs a channel before it will show the permission prompt. No-op elsewhere. Never rejects.
 *
 * On the author's Pixel (Android 17, expo-notifications 58) the call creates the channel but then
 * rejects with a NullPointerException while converting the created channel back to JavaScript.
 * Treating that as fatal blocked every reminder and the permission prompt, so an error here is
 * only logged: scheduling goes on, and a channel that really is missing shows up in the developer
 * gallery's notification check.
 */
export function ensureReminderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  channel ??= Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: t('notifications.channelName'),
    importance: AndroidImportance.DEFAULT,
  }).then(
    () => undefined,
    (e: unknown) => {
      console.warn('The reminder channel call reported an error; scheduling anyway.', e);
    },
  );
  return channel;
}
