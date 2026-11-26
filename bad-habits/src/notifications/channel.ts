import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { t } from 'i18next';

export const CHANNEL_ID = 'reminders';

let channel: Promise<unknown> | null = null;

/**
 * Creates the Android channel every notification is posted on, once per app run. Android 13+
 * also needs a channel before it will show the permission prompt. No-op elsewhere.
 */
export function ensureReminderChannel(): Promise<unknown> {
  if (Platform.OS !== 'android') return Promise.resolve();
  channel ??= (async () => {
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: t('notifications.channelName'),
        importance: AndroidImportance.DEFAULT,
      });
    } catch (e) {
      channel = null; // try again next time
      throw e;
    }
  })();
  return channel;
}
