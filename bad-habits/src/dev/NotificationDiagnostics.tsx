import { useState } from 'react';
import { Platform, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useTranslation } from 'react-i18next';
import { CHANNEL_ID, ensureReminderChannel } from '@/notifications/channel';
import { ensureNotificationPermission } from '@/notifications/permissions';
import { staleIds, syncNotifications } from '@/notifications/scheduler';
import { planFromState } from '@/notifications/sync';
import { useStoreApi } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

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
    // Before the steps below add tests and re-apply the schedule: what the app left on the phone.
    out.push(
      await step('Scheduled vs plan', async () => {
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        const plan = planFromState(store.getState(), new Date(), t);
        const ids = scheduled.map((n) => n.identifier);
        const stale = new Set(staleIds(ids, plan));
        return [
          `${scheduled.length} scheduled, ${plan.length} planned, ${stale.size} not in plan`,
          'Scheduled:',
          ...scheduled.map(
            (n) =>
              `• ${n.identifier} ${JSON.stringify(n.trigger)}${stale.has(n.identifier) ? ' (not in plan)' : ''}`,
          ),
          'Plan:',
          ...plan.map(
            (n) =>
              `• ${n.id} ${n.hour}:${String(n.minute).padStart(2, '0')}${ids.includes(n.id) ? '' : ' (not scheduled)'}`,
          ),
        ].join('\n');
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
      await step('Apply the app schedule', async () => {
        const plan = planFromState(store.getState(), new Date(), t);
        await syncNotifications(plan);
        return `${plan.length} planned`;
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
      {lines.map((line, i) => (
        <Text key={i} variant="caption" selectable>
          {line}
        </Text>
      ))}
    </View>
  );
}
