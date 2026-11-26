import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { initI18n } from '@/i18n';
import type { PlannedNotification } from '../plan';
import { syncNotifications } from '../scheduler';

initI18n();
const mocked = jest.mocked(Notifications);

const reminder: PlannedNotification = {
  kind: 'reminder',
  id: 'reminder:read:1',
  habitId: 'read',
  weekday: 1,
  hour: 21,
  minute: 0,
  title: '📚 Read',
  body: 'I will read at 21:00.',
  categoryId: 'log-minutes',
  url: null,
};
const money: PlannedNotification = {
  ...reminder,
  id: 'reminder:save:0',
  habitId: 'save',
  weekday: 0,
  categoryId: null,
  url: '/habit/save?log=1',
};
const evening: PlannedNotification = {
  kind: 'evening',
  id: 'evening:2026-11-26',
  date: '2026-11-26',
  hour: 21,
  minute: 30,
  count: 2,
  title: 'Evening check',
  body: '2 habits left today.',
};

beforeEach(() => jest.clearAllMocks());

describe('syncNotifications', () => {
  it('cancels everything, then schedules each planned entry by id', async () => {
    const order: string[] = [];
    mocked.cancelAllScheduledNotificationsAsync.mockImplementation(async () => {
      order.push('cancel');
    });
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      order.push(`schedule:${req.identifier}`);
      return req.identifier ?? '';
    });

    await syncNotifications([reminder, money, evening]);

    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(order).toEqual([
      'cancel',
      'schedule:reminder:read:1',
      'schedule:reminder:save:0',
      'schedule:evening:2026-11-26',
    ]);
    const calls = mocked.scheduleNotificationAsync.mock.calls.map(([req]) => req);
    expect(calls[0]).toEqual({
      identifier: 'reminder:read:1',
      content: {
        title: '📚 Read',
        body: 'I will read at 21:00.',
        data: { habitId: 'read' },
        categoryIdentifier: 'log-minutes',
      },
      trigger: { type: 'weekly', weekday: 2, hour: 21, minute: 0 },
    });
    expect(calls[1]).toEqual({
      identifier: 'reminder:save:0',
      content: {
        title: '📚 Read',
        body: 'I will read at 21:00.',
        data: { habitId: 'save', url: '/habit/save?log=1' },
      },
      trigger: { type: 'weekly', weekday: 1, hour: 21, minute: 0 },
    });
    expect(calls[2]).toEqual({
      identifier: 'evening:2026-11-26',
      content: { title: 'Evening check', body: '2 habits left today.', data: {} },
      trigger: { type: 'date', date: new Date(2026, 10, 26, 21, 30, 0) },
    });
  });

  it('schedules an every-day reminder as one daily trigger', async () => {
    await syncNotifications([{ ...reminder, id: 'reminder:read:daily', weekday: null }]);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync.mock.calls[0][0]).toMatchObject({
      identifier: 'reminder:read:daily',
      trigger: { type: 'daily', hour: 21, minute: 0 },
    });
  });

  it('creates the Android channel once and schedules on it', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await syncNotifications([reminder]);
    await syncNotifications([evening]);
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledTimes(1);
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
      'reminders',
      expect.objectContaining({ name: 'Reminders' }),
    );
    const triggers = mocked.scheduleNotificationAsync.mock.calls.map(([req]) => req.trigger);
    expect(triggers).toEqual([
      expect.objectContaining({ type: 'weekly', channelId: 'reminders' }),
      expect.objectContaining({ type: 'date', channelId: 'reminders' }),
    ]);
  });
});
