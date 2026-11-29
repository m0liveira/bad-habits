import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { CHANNEL_ID, ensureReminderChannel } from './channel';
import type { PlannedNotification } from './plan';

function triggerFor(n: PlannedNotification): Notifications.SchedulableNotificationTriggerInput {
  const channel = Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {};
  if (n.kind === 'reminder') {
    if (n.weekday === null) {
      return {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: n.hour,
        minute: n.minute,
        ...channel,
      };
    }
    return {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      // Expo counts weekdays 1-7 from Sunday; the domain counts 0-6.
      weekday: n.weekday + 1,
      hour: n.hour,
      minute: n.minute,
      ...channel,
    };
  }
  const [y, m, d] = n.date.split('-').map(Number);
  return {
    type: Notifications.SchedulableTriggerInputTypes.DATE,
    date: new Date(y, m - 1, d, n.hour, n.minute, 0),
    ...channel,
  };
}

function contentFor(n: PlannedNotification): Notifications.NotificationContentInput {
  if (n.kind === 'evening') return { title: n.title, body: n.body, data: {} };
  return {
    title: n.title,
    body: n.body,
    data: n.url ? { habitId: n.habitId, url: n.url } : { habitId: n.habitId },
    ...(n.categoryId ? { categoryIdentifier: n.categoryId } : {}),
  };
}

/**
 * Replaces everything scheduled with `plan`: daily or weekly triggers for reminders, dated ones
 * for evenings.
 */
export async function syncNotifications(plan: PlannedNotification[]): Promise<void> {
  await ensureReminderChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: contentFor(n),
      trigger: triggerFor(n),
    });
  }
}
