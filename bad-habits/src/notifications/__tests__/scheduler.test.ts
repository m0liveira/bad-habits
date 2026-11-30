import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { initI18n } from '@/i18n';
import { asRead, installFakePhone, type FakeRequest } from '../../../test/fakePhone';
import type { PlannedNotification } from '../plan';
import { repairNotifications, staleIds, syncNotifications } from '../scheduler';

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

let phone: Map<string, FakeRequest>;

beforeEach(() => {
  jest.resetAllMocks();
  phone = installFakePhone();
});

const at = (hour: number): FakeRequest => ({ trigger: { type: 'daily', hour, minute: 0 } });
const firesAt = (hour: number) =>
  expect.objectContaining({ trigger: expect.objectContaining({ hour }) });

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
    phone.set('reminder:old:daily', at(8));
    phone.set('evening:2026-11-29', at(8));
    phone.set('reminder:h1:daily', at(8));

    await syncNotifications([daily('h1')]);

    const cancelled = mocked.cancelScheduledNotificationAsync.mock.calls.map(([id]) => id);
    expect(cancelled).toEqual(['reminder:old:daily', 'evening:2026-11-29']);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync.mock.calls[0][0].identifier).toBe('reminder:h1:daily');
    expect([...phone]).toEqual([['reminder:h1:daily', firesAt(21)]]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('re-checks after scheduling and cancels anything left over', async () => {
    phone.set('reminder:old:daily', at(8));
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      phone.set(req.identifier ?? '', { trigger: asRead(req.trigger) });
      // Android re-arms a repeating reminder that fires while the sync is running.
      phone.set('reminder:old:daily', at(8));
      return req.identifier ?? '';
    });

    await syncNotifications([daily('h1')]);

    expect([...phone.keys()]).toEqual(['reminder:h1:daily']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Notifications left over after sync', ['reminder:old:daily']);
  });

  it('still replaces everything when cancelling all fails, then reports the failure', async () => {
    phone.set('reminder:old:daily', at(8));
    phone.set('reminder:h1:daily', at(8));
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValue(new Error('cancel all broke'));

    await expect(syncNotifications([daily('h1')])).rejects.toThrow('cancel all broke');

    expect([...phone]).toEqual([['reminder:h1:daily', firesAt(21)]]);
  });

  it('still replaces everything when the scheduled list cannot be read', async () => {
    phone.set('reminder:old:daily', at(8));
    mocked.getAllScheduledNotificationsAsync.mockRejectedValue(new Error('cannot read'));

    await expect(syncNotifications([daily('h1')])).rejects.toThrow('cannot read');

    expect([...phone.keys()]).toEqual(['reminder:h1:daily']);
  });

  it('cancels the other stale notifications when one cancel and cancelling all fail', async () => {
    phone.set('reminder:stuck:daily', at(8));
    phone.set('reminder:old:daily', at(8));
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
      phone.set(req.identifier ?? '', { trigger: asRead(req.trigger) });
      throw new Error('rejected after scheduling');
    });

    await expect(syncNotifications([daily('h1'), daily('h2')])).rejects.toThrow(
      'rejected after scheduling',
    );

    expect([...phone.keys()]).toEqual(['reminder:h1:daily', 'reminder:h2:daily']);
  });

  it('cancels a planned id that survives cancelling all before scheduling it again', async () => {
    phone.set('reminder:h1:daily', at(8));
    mocked.cancelAllScheduledNotificationsAsync.mockResolvedValue(undefined);
    const atSchedule: string[][] = [];
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      atSchedule.push([...phone.keys()]);
      phone.set(req.identifier ?? '', { trigger: asRead(req.trigger) });
      return req.identifier ?? '';
    });

    await syncNotifications([daily('h1')]);

    expect(atSchedule).toEqual([[]]);
    expect([...phone]).toEqual([['reminder:h1:daily', firesAt(21)]]);
  });

  it('leaves no old time behind when one schedule call fails, and schedules the rest', async () => {
    phone.set('reminder:h1:daily', at(8));
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValue(new Error('cancel all broke'));
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      if (req.identifier === 'reminder:h1:daily') throw new Error('schedule broke');
      phone.set(req.identifier ?? '', { trigger: asRead(req.trigger) });
      return req.identifier ?? '';
    });

    await expect(syncNotifications([daily('h1'), daily('h2')])).rejects.toThrow('schedule broke');

    expect([...phone.keys()]).toEqual(['reminder:h2:daily']);
  });

  it('runs overlapping syncs one at a time, so the last plan wins', async () => {
    const before = syncNotifications([daily('h1'), daily('archived'), daily('deleted')]);
    const after = syncNotifications([daily('h1', 7)]);
    await Promise.all([before, after]);
    expect([...phone]).toEqual([['reminder:h1:daily', firesAt(7)]]);
  });

  it('runs the next sync after one that failed', async () => {
    mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('schedule broke'));
    await expect(syncNotifications([daily('h1')])).rejects.toThrow('schedule broke');
    await syncNotifications([daily('h1')]);
    expect([...phone.keys()]).toEqual(['reminder:h1:daily']);
  });

  it('still replaces everything when only the second read of the list fails', async () => {
    phone.set('reminder:old:daily', at(8));
    phone.set('reminder:h1:daily', at(8));
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValue(new Error('cancel all broke'));
    const read = mocked.getAllScheduledNotificationsAsync.getMockImplementation()!;
    let reads = 0;
    mocked.getAllScheduledNotificationsAsync.mockImplementation(async () => {
      reads += 1;
      if (reads === 2) throw new Error('second read broke');
      return read();
    });
    const atSchedule: string[][] = [];
    const schedule = mocked.scheduleNotificationAsync.getMockImplementation()!;
    mocked.scheduleNotificationAsync.mockImplementation(async (req) => {
      atSchedule.push([...phone.keys()]);
      return schedule(req);
    });

    await expect(syncNotifications([daily('h1')])).rejects.toThrow('second read broke');

    expect(atSchedule).toEqual([[]]);
    expect([...phone]).toEqual([['reminder:h1:daily', firesAt(21)]]);
  });
});

describe('repairNotifications', () => {
  const plan = [daily('h1'), reminder, money, evening];
  const now = new Date(2026, 10, 26, 20, 0);
  const late = new Date(2026, 10, 26, 21, 33);

  /** Leaves the phone holding these entries, and forgets the calls that put them there. */
  const holding = async (entries: PlannedNotification[]) => {
    await syncNotifications(entries);
    jest.clearAllMocks();
  };
  const scheduledNow = () =>
    mocked.scheduleNotificationAsync.mock.calls.map(([req]) => req.identifier);
  const cancelledNow = () => mocked.cancelScheduledNotificationAsync.mock.calls.map(([id]) => id);
  /** Cancelling all, or scheduling again, would move a pending reminder to its next day. */
  const expectTouched = (p: { cancelled: string[]; scheduled: string[] }) => {
    expect(mocked.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect({ cancelled: cancelledNow(), scheduled: scheduledNow() }).toEqual(p);
  };

  it('leaves what matches alone, so a due reminder that is still pending arrives', async () => {
    await holding(plan);
    await repairNotifications(plan, null, now);
    expectTouched({ cancelled: [], scheduled: [] });
    expect([...phone.keys()]).toEqual(plan.map((n) => n.id));
  });

  it('cancels a stale id and touches nothing else', async () => {
    await holding([...plan, daily('old')]);
    await repairNotifications(plan, null, now);
    expectTouched({ cancelled: ['reminder:old:daily'], scheduled: [] });
  });

  it('schedules a missing entry and touches nothing else', async () => {
    await holding([reminder, money, evening]);
    await repairNotifications(plan, null, now);
    expectTouched({ cancelled: [], scheduled: ['reminder:h1:daily'] });
  });

  it.each<[string, PlannedNotification, PlannedNotification]>([
    ['time', daily('h1', 8), daily('h1')],
    ['weekday', { ...reminder, weekday: 2 }, reminder],
    ['date', { ...evening, date: '2026-11-27' }, evening],
    ['title', { ...reminder, title: 'Old name' }, reminder],
    ['body', { ...evening, body: '3 habits left today.' }, evening],
    ['log action', { ...reminder, categoryId: 'log-count' }, reminder],
    ['missing log action', { ...reminder, categoryId: null }, reminder],
    ['screen to open', { ...money, url: null }, money],
    ['habit', { ...money, habitId: 'other' }, money],
  ])('replaces an entry with the wrong %s', async (_what, old, right) => {
    await holding([old, daily('h2')]);
    await repairNotifications([right, daily('h2')], null, now);
    expectTouched({ cancelled: [right.id], scheduled: [right.id] });
    // A second repair finds nothing left to fix.
    jest.clearAllMocks();
    await repairNotifications([right, daily('h2')], null, now);
    expectTouched({ cancelled: [], scheduled: [] });
  });

  it('replaces an entry whose trigger it cannot read', async () => {
    await holding(plan);
    phone.get('reminder:h1:daily')!.trigger = { type: 'calendar', dateComponents: { hour: 21 } };
    await repairNotifications(plan, null, now);
    expectTouched({ cancelled: ['reminder:h1:daily'], scheduled: ['reminder:h1:daily'] });
    expect(phone.get('reminder:h1:daily')).toEqual(firesAt(21));
  });

  it('accepts empty data and an empty log action read back as null', async () => {
    await holding([money, evening]);
    Object.assign(phone.get(evening.id)!.content!, { data: null });
    Object.assign(phone.get(money.id)!.content!, { categoryIdentifier: null });
    await repairNotifications([money, evening], null, now);
    expectTouched({ cancelled: [], scheduled: [] });
  });

  it("keeps today's evening check when its time has passed and it has not arrived yet", async () => {
    await holding([reminder, evening]);
    await repairNotifications([reminder], evening.id, late);
    expectTouched({ cancelled: [], scheduled: [] });
    expect([...phone.keys()]).toEqual([reminder.id, evening.id]);
  });

  it('cancels evening checks that are still ahead and not in the plan', async () => {
    const id = 'evening:2026-11-27' as const;
    await holding([reminder, evening, { ...evening, id, date: '2026-11-27' }]);
    // Called due, but the phone would only show it later: an old time.
    await repairNotifications([reminder], evening.id, now);
    expectTouched({ cancelled: [evening.id, id], scheduled: [] });
  });

  it('cancels a pending evening check that is no longer due', async () => {
    await holding([reminder, evening]);
    await repairNotifications([reminder], null, late);
    expectTouched({ cancelled: [evening.id], scheduled: [] });
  });

  it('touches nothing and reports it when the scheduled list cannot be read', async () => {
    await holding(plan);
    mocked.getAllScheduledNotificationsAsync.mockRejectedValue(new Error('cannot read'));
    await expect(repairNotifications(plan, null, now)).rejects.toThrow('cannot read');
    expectTouched({ cancelled: [], scheduled: [] });
  });

  it('repairs the rest when one call fails, then reports it', async () => {
    await holding([daily('old'), daily('h1', 8)]);
    mocked.cancelScheduledNotificationAsync.mockImplementation(async (id) => {
      if (id === 'reminder:old:daily') throw new Error('stuck');
      phone.delete(id);
    });
    await expect(repairNotifications([daily('h1')], null, now)).rejects.toThrow('stuck');
    expectTouched({
      cancelled: ['reminder:old:daily', 'reminder:h1:daily'],
      scheduled: ['reminder:h1:daily'],
    });
    expect(phone.get('reminder:h1:daily')).toEqual(firesAt(21));
  });

  it('waits for a sync that is still running', async () => {
    const replacing = syncNotifications([daily('h1', 8), daily('old')]);
    await Promise.all([replacing, repairNotifications([daily('h1')], null, now)]);
    expect([...phone]).toEqual([['reminder:h1:daily', firesAt(21)]]);
  });
});
