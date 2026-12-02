import { useState } from 'react';
import { Platform, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useTranslation } from 'react-i18next';
import { CHANNEL_ID, ensureReminderChannel } from '@/notifications/channel';
import { ensureNotificationPermission } from '@/notifications/permissions';
import { syncNotifications } from '@/notifications/scheduler';
import { planFromState } from '@/notifications/sync';
import { useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { compareSchedule, type ScheduleRow } from './compareSchedule';

const describe = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Runs one step and reports its result or its error, so one failure doesn't hide the rest. */
async function step(label: string, run: () => Promise<string>): Promise<string> {
  try {
    return `${label}: ${await run()}`;
  } catch (e) {
    return `${label}: FAILED, ${describe(e)}`;
  }
}

/**
 * Dev only (in the gallery): checks each part of the notification path on the device, to tell
 * "notifications never show" apart from "scheduling fails" and "Android delays the alarm".
 */
export function NotificationDiagnostics() {
  const { space } = useTheme();
  const { t } = useTranslation();
  const store = useStoreApi();
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  // Read-only: shows what the app's own sync left on the phone, without repairing it.
  const compare = async () => {
    setBusy(true);
    const line = await step('Scheduled vs plan', async () => {
      const rows = compareSchedule(
        await Notifications.getAllScheduledNotificationsAsync(),
        planFromState(store.getState(), new Date(), t),
      );
      const count = (status: ScheduleRow['status']) =>
        rows.filter((r) => r.status === status).length;
      return [
        `${count('not in plan')} not in plan, ${count('wrong time')} wrong time, ${count('not scheduled')} not scheduled, ${count('time unknown')} time unknown`,
        ...rows.map(
          (r) =>
            `• ${r.id}: ${r.status}, scheduled ${r.scheduledAt ?? 'unknown or none'}, plan ${r.plannedAt ?? 'none'}`,
        ),
      ].join('\n');
    });
    setLines([line]);
    setBusy(false);
  };

  // An empty plan goes through the app's own queue, so it can't overlap a sync that is running.
  const deleteAll = async () => {
    setBusy(true);
    const line = await step('Delete all scheduled', async () => {
      // Only for the list: a phone that can't be read is still cleared.
      const before = await Notifications.getAllScheduledNotificationsAsync().catch(() => null);
      await syncNotifications([]);
      const left = await Notifications.getAllScheduledNotificationsAsync();
      return [
        `${before?.length ?? 'unknown number'} found, ${left.length} left`,
        ...(before ?? []).map((n) => `• ${n.identifier}: ${n.content.title ?? 'no title'}`),
        'Your habits’ reminders come back when you leave the app and come back.',
      ].join('\n');
    });
    setLines([line]);
    setBusy(false);
  };

  const run = async () => {
    setBusy(true);
    const out: string[] = [];
    out.push(
      await step('Permission', async () => {
        const p = await Notifications.getPermissionsAsync();
        return `${p.status}, can ask again ${String(p.canAskAgain)}`;
      }),
    );
    if (Platform.OS === 'android') {
      out.push(
        await step('Exact alarms', async () => {
          const p = await Notifications.getExactAlarmPermissionsAsync();
          return p.granted ? 'allowed' : 'not allowed (Android may deliver late)';
        }),
      );
    }
    out.push(
      await step('Channel', async () => {
        await ensureReminderChannel();
        return 'ok';
      }),
    );
    out.push(
      await step('Show one now', async () => {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Test: now', body: 'Shown straight away.' },
          trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
        });
        return 'sent';
      }),
    );
    // Before the 60 s test: it cancels everything that is not in the plan.
    out.push(
      await step('Apply the app schedule', async () => {
        const plan = planFromState(store.getState(), new Date(), t);
        await syncNotifications(plan);
        return `${plan.length} planned`;
      }),
    );
    out.push(
      await step('Schedule one in 60 s', async () => {
        await ensureNotificationPermission();
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Test: 60 s', body: 'Scheduled one minute earlier.' },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 60,
            ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
          },
        });
        return 'scheduled';
      }),
    );
    out.push(
      await step('Scheduled now', async () => {
        const all = await Notifications.getAllScheduledNotificationsAsync();
        const rows = all.map((n) => `• ${n.identifier} ${JSON.stringify(n.trigger)}`);
        return [String(all.length), ...rows].join('\n');
      }),
    );
    setLines(out);
    setBusy(false);
  };

  return (
    <View style={{ gap: space.sm }}>
      <Button
        label={busy ? 'Checking…' : 'Run notification check'}
        tone="secondary"
        disabled={busy}
        onPress={() => void run()}
      />
      <Button
        label="Scheduled vs plan (read-only)"
        tone="secondary"
        disabled={busy}
        onPress={() => void compare()}
      />
      <Button
        label="Delete all scheduled notifications"
        tone="danger"
        disabled={busy}
        onPress={() => void deleteAll()}
      />
      {lines.map((line, i) => (
        <Text key={i} variant="caption" selectable>
          {line}
        </Text>
      ))}
    </View>
  );
}
