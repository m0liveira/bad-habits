import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { initI18n } from '@/i18n';
import type { PlannedNotification } from '../plan';
import { staleIds, syncNotifications } from '../scheduler';

initI18n();
const mocked = jest.mocked(Notifications);

const reminder: PlannedNotification = {
  kind: 'reminder',
  id: 'reminder:read:1',
  habitId: 'read',
  weekday: 1,
  hour: 21,
  minute: 0,
  title: 'Read',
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

const daily = (habitId: string, hour = 21): PlannedNotification => ({
  ...reminder,
  id: `reminder:${habitId}:daily`,
  habitId,
  weekday: null,
  hour,
});

type Trigger = { hour?: number };
/** What the fake phone would fire, by identifier: survives until cancelled or replaced. */
let phone: Map<string, Trigger>;

beforeEach(() => {
  jest.resetAllMocks();
  phone = new Map();
  mocked.setNotificationChannelAsync.mockResolvedValue(null);
  mocked.getAllScheduledNotificationsAsync.mockImplementation(async () =>
    [...phone.keys()].map(
      (identifier) => ({ identifier }) as unknown as Notifications.NotificationRequest,
    ),
  );
  mocked.cancelScheduledNotificationAsync.mockImplementation(async (id) => {
    phone.delete(id);
  });
  mocked.cancelAllScheduledNotificationsAsync.mockImplementation(async () => {
    phone.clear();
  });
  mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
    phone.set(req.identifier ?? '', req.trigger as Trigger);
    return req.identifier ?? '';
  });
});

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
        title: 'Read',
        body: 'I will read at 21:00.',
        data: { habitId: 'read' },
        categoryIdentifier: 'log-minutes',
      },
      trigger: { type: 'weekly', weekday: 2, hour: 21, minute: 0 },
    });
    expect(calls[1]).toEqual({
      identifier: 'reminder:save:0',
      content: {
        title: 'Read',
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

describe('staleIds', () => {
  it('returns the scheduled ids the plan does not have', () => {
    expect(staleIds(['a', 'reminder:read:1'], [reminder])).toEqual(['a']);
  });
});

describe('replacing what is already scheduled', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('cancels every scheduled notification that is not in the plan, one by one', async () => {
    phone.set('reminder:old:daily', {});
    phone.set('evening:2026-11-29', {});
    phone.set('reminder:h1:daily', { hour: 8 });

    await syncNotifications([daily('h1')]);

    const cancelled = mocked.cancelScheduledNotificationAsync.mock.calls.map(([id]) => id);
    expect(cancelled).toEqual(['reminder:old:daily', 'evening:2026-11-29']);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync.mock.calls[0][0].identifier).toBe('reminder:h1:daily');
    expect([...phone]).toEqual([['reminder:h1:daily', expect.objectContaining({ hour: 21 })]]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('re-checks after scheduling and cancels anything left over', async () => {
    phone.set('reminder:old:daily', {});
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      phone.set(req.identifier ?? '', req.trigger as Trigger);
      // Android re-arms a repeating reminder that fires while the sync is running.
      phone.set('reminder:old:daily', {});
      return req.identifier ?? '';
    });

    await syncNotifications([daily('h1')]);

    expect([...phone.keys()]).toEqual(['reminder:h1:daily']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Notifications left over after sync', ['reminder:old:daily']);
  });

  it('still replaces everything when cancelling all fails, then reports the failure', async () => {
    phone.set('reminder:old:daily', {});
    phone.set('reminder:h1:daily', { hour: 8 });
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValue(new Error('cancel all broke'));

    await expect(syncNotifications([daily('h1')])).rejects.toThrow('cancel all broke');

    expect([...phone]).toEqual([['reminder:h1:daily', expect.objectContaining({ hour: 21 })]]);
  });

  it('still replaces everything when the scheduled list cannot be read', async () => {
    phone.set('reminder:old:daily', {});
    mocked.getAllScheduledNotificationsAsync.mockRejectedValue(new Error('cannot read'));

    await expect(syncNotifications([daily('h1')])).rejects.toThrow('cannot read');

    expect([...phone.keys()]).toEqual(['reminder:h1:daily']);
  });

  it('cancels the other stale notifications when one cancel and cancelling all fail', async () => {
    phone.set('reminder:stuck:daily', {});
    phone.set('reminder:old:daily', {});
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValue(new Error('cancel all broke'));
    mocked.cancelScheduledNotificationAsync.mockImplementation(async (id) => {
      if (id === 'reminder:stuck:daily') throw new Error('stuck');
      phone.delete(id);
    });

    await expect(syncNotifications([daily('h1')])).rejects.toThrow('stuck');

    expect([...phone.keys()]).toEqual(['reminder:stuck:daily', 'reminder:h1:daily']);
  });

  it('keeps a reminder whose schedule call rejects after doing its work', async () => {
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      phone.set(req.identifier ?? '', req.trigger as Trigger);
      throw new Error('rejected after scheduling');
    });

    await expect(syncNotifications([daily('h1'), daily('h2')])).rejects.toThrow(
      'rejected after scheduling',
    );

    expect([...phone.keys()]).toEqual(['reminder:h1:daily', 'reminder:h2:daily']);
  });

  it('cancels a planned id that survives cancelling all before scheduling it again', async () => {
    phone.set('reminder:h1:daily', { hour: 8 });
    mocked.cancelAllScheduledNotificationsAsync.mockResolvedValue(undefined);
    const atSchedule: string[][] = [];
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      atSchedule.push([...phone.keys()]);
      phone.set(req.identifier ?? '', req.trigger as Trigger);
      return req.identifier ?? '';
    });

    await syncNotifications([daily('h1')]);

    expect(atSchedule).toEqual([[]]);
    expect([...phone]).toEqual([['reminder:h1:daily', expect.objectContaining({ hour: 21 })]]);
  });

  it('leaves no old time behind when one schedule call fails, and schedules the rest', async () => {
    phone.set('reminder:h1:daily', { hour: 8 });
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValue(new Error('cancel all broke'));
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      if (req.identifier === 'reminder:h1:daily') throw new Error('schedule broke');
      phone.set(req.identifier ?? '', req.trigger as Trigger);
      return req.identifier ?? '';
    });

    await expect(syncNotifications([daily('h1'), daily('h2')])).rejects.toThrow('schedule broke');

    expect([...phone.keys()]).toEqual(['reminder:h2:daily']);
  });

  it('runs overlapping syncs one at a time, so the last plan wins', async () => {
    const before = syncNotifications([daily('h1'), daily('archived'), daily('deleted')]);
    const after = syncNotifications([daily('h1', 7)]);
    await Promise.all([before, after]);
    expect([...phone]).toEqual([['reminder:h1:daily', expect.objectContaining({ hour: 7 })]]);
  });

  it('runs the next sync after one that failed', async () => {
    mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('schedule broke'));
    await expect(syncNotifications([daily('h1')])).rejects.toThrow('schedule broke');
    await syncNotifications([daily('h1')]);
    expect([...phone.keys()]).toEqual(['reminder:h1:daily']);
  });
});
