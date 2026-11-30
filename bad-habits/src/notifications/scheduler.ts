import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { CHANNEL_ID, ensureReminderChannel } from './channel';
import type { PlannedNotification } from './plan';
import { plannedTime, scheduledDate, scheduledTime } from './scheduledTime';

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

/** Native calls that are all tried, even when another one fails; `report` rejects if any did. */
function nativeCalls() {
  const failures: unknown[] = [];
  const attempt = async <T>(call: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await call();
    } catch (e) {
      failures.push(e);
      return fallback;
    }
  };
  return {
    attempt,
    async cancelEach(ids: string[]): Promise<void> {
      for (const id of ids) {
        await attempt(() => Notifications.cancelScheduledNotificationAsync(id), undefined);
      }
    },
    async scheduleEach(entries: PlannedNotification[]): Promise<void> {
      for (const n of entries) {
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
    },
    report(): void {
      if (failures.length === 0) return;
      const messages = failures.map((e) => (e instanceof Error ? e.message : String(e)));
      throw new Error(`Notification calls failed: ${messages.join('; ')}`);
    },
  };
}

/**
 * Makes `plan` the only thing scheduled. Every native call is tried even when another one fails,
 * so no single failure can keep an old notification alive. Rejects at the end if any call failed.
 */
async function replaceScheduled(plan: PlannedNotification[]): Promise<void> {
  const { attempt, cancelEach, scheduleEach, report } = nativeCalls();
  await ensureReminderChannel();
  const before = await attempt(scheduledIds, []);
  await cancelEach(staleIds(before, plan));
  await attempt(() => Notifications.cancelAllScheduledNotificationsAsync(), undefined);
  // Nothing should be left, planned or not: a planned id here still has its old time.
  await cancelEach(await attempt(scheduledIds, before));

  // From here on a planned id is never cancelled: a schedule call may do its work and then reject,
  // as the channel call does on the author's phone (see channel.ts).
  await scheduleEach(plan);

  const leftOver = staleIds(await attempt(scheduledIds, []), plan);
  if (leftOver.length > 0) {
    await cancelEach(leftOver);
    console.warn('Notifications left over after sync', leftOver);
  }
  report();
}

/** Whether the phone would show `n` at its planned time, with its planned text and actions. */
function matches(
  { trigger, content }: Notifications.NotificationRequest,
  n: PlannedNotification,
): boolean {
  if (scheduledTime(trigger) !== plannedTime(n)) return false;
  const planned = contentFor(n);
  return (
    content.title === planned.title &&
    content.body === planned.body &&
    (content.categoryIdentifier ?? null) === (planned.categoryIdentifier ?? null) &&
    content.data?.habitId === planned.data?.habitId &&
    content.data?.url === planned.data?.url
  );
}

/** Replaces only what differs from `plan`. Rejects without touching anything if it cannot read. */
async function repairScheduled(
  plan: PlannedNotification[],
  dueEvening: string | null,
  now: Date,
): Promise<void> {
  const { cancelEach, scheduleEach, report } = nativeCalls();
  await ensureReminderChannel();
  const planned = new Map<string, PlannedNotification>(plan.map((n) => [n.id, n]));
  const right = new Set<string>();
  const wrong: string[] = [];
  for (const request of await Notifications.getAllScheduledNotificationsAsync()) {
    const id = request.identifier;
    const n = planned.get(id);
    const at = scheduledDate(request.trigger);
    const aboutToArrive = id === dueEvening && at !== null && at <= now;
    if (aboutToArrive || (n && matches(request, n))) right.add(id);
    else wrong.push(id);
  }
  // Cancel first, as in a full replace: a planned id is never cancelled after it is scheduled.
  await cancelEach(wrong);
  await scheduleEach(plan.filter((n) => !right.has(n.id)));
  report();
}

let queue: Promise<void> = Promise.resolve();

// Calls run one at a time whoever makes them (the app, the background task, the developer
// gallery): overlapping ones would put an older plan's entries back.
function enqueue(work: () => Promise<void>): Promise<void> {
  const run = queue.then(work);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * Replaces everything scheduled with `plan`: daily or weekly triggers for reminders, dated ones
 * for evenings. A reminder that is due but not delivered yet moves to its next day.
 */
export function syncNotifications(plan: PlannedNotification[]): Promise<void> {
  return enqueue(() => replaceScheduled(plan));
}

/**
 * Makes the phone match `plan` without touching what already does. Android delivers late when
 * exact alarms are not allowed, and scheduling a due reminder again would skip today's.
 * `dueEvening` (see `dueEveningId`) is today's evening check, kept while it is late itself.
 */
export function repairNotifications(
  plan: PlannedNotification[],
  dueEvening: string | null,
  now: Date,
): Promise<void> {
  return enqueue(() => repairScheduled(plan, dueEvening, now));
}
