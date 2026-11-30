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

/** The scheduled identifiers that are not in `plan`. */
export function staleIds(scheduled: string[], plan: PlannedNotification[]): string[] {
  const planned = new Set<string>(plan.map((n) => n.id));
  return scheduled.filter((id) => !planned.has(id));
}

const scheduledIds = async (): Promise<string[]> =>
  (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);

/**
 * Makes `plan` the only thing scheduled. Every native call is tried even when another one fails,
 * so no single failure can keep an old notification alive. Rejects at the end if any call failed.
 */
async function replaceScheduled(plan: PlannedNotification[]): Promise<void> {
  const failures: unknown[] = [];
  const attempt = async <T>(call: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await call();
    } catch (e) {
      failures.push(e);
      return fallback;
    }
  };
  const cancelEach = async (ids: string[]): Promise<void> => {
    for (const id of ids) {
      await attempt(() => Notifications.cancelScheduledNotificationAsync(id), undefined);
    }
  };

  await ensureReminderChannel();
  const before = await attempt(scheduledIds, []);
  await cancelEach(staleIds(before, plan));
  await attempt(() => Notifications.cancelAllScheduledNotificationsAsync(), undefined);
  // Nothing should be left, planned or not: a planned id here still has its old time.
  await cancelEach(await attempt(scheduledIds, before));

  // From here on a planned id is never cancelled: a schedule call may do its work and then reject,
  // as the channel call does on the author's phone (see channel.ts).
  for (const n of plan) {
    await attempt(
      () =>
        Notifications.scheduleNotificationAsync({
          identifier: n.id,
          content: contentFor(n),
          trigger: triggerFor(n),
        }),
      null,
    );
  }

  const leftOver = staleIds(await attempt(scheduledIds, []), plan);
  if (leftOver.length > 0) {
    await cancelEach(leftOver);
    console.warn('Notifications left over after sync', leftOver);
  }
  if (failures.length > 0) {
    const messages = failures.map((e) => (e instanceof Error ? e.message : String(e)));
    throw new Error(`Notification calls failed: ${messages.join('; ')}`);
  }
}

let queue: Promise<void> = Promise.resolve();

/**
 * Replaces everything scheduled with `plan`: daily or weekly triggers for reminders, dated ones
 * for evenings. Calls run one at a time whoever makes them (the app, the background task, the
 * developer gallery): overlapping ones would put an older plan's entries back.
 */
export function syncNotifications(plan: PlannedNotification[]): Promise<void> {
  const run = queue.then(() => replaceScheduled(plan));
  queue = run.catch(() => undefined);
  return run;
}
