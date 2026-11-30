import type { PlannedNotification } from '@/notifications/plan';
import { compareSchedule } from '../compareSchedule';

const daily: PlannedNotification = {
  kind: 'reminder',
  id: 'reminder:read:daily',
  habitId: 'read',
  weekday: null,
  hour: 21,
  minute: 5,
  title: 'Read',
  body: 'Read',
  categoryId: null,
  url: null,
};
const weekly: PlannedNotification = { ...daily, id: 'reminder:read:1', weekday: 1 };
const evening: PlannedNotification = {
  kind: 'evening',
  id: 'evening:2026-11-26',
  date: '2026-11-26',
  hour: 21,
  minute: 30,
  count: 1,
  title: 'Evening check',
  body: '1 habit left today.',
};

const check = (plan: PlannedNotification, trigger: unknown) =>
  compareSchedule([{ identifier: plan.id, trigger }], [plan])[0];

// The shapes Android's getAllScheduledNotificationsAsync returns.
const android = { channelId: 'reminders', delivery: 'bestEffort' };
const dailyAt = (hour: number, minute: number) => ({ ...android, type: 'daily', hour, minute });
const weeklyAt = (weekday: number, hour: number, minute: number) => ({
  ...android,
  type: 'weekly',
  weekday,
  hour,
  minute,
});
const dateAt = (d: Date) => ({ ...android, type: 'date', repeats: false, value: d.getTime() });

describe('compareSchedule', () => {
  it.each([
    ['daily', daily, dailyAt(21, 5), 'every day 21:05'],
    ['weekly, with Expo weekdays from 1', weekly, weeklyAt(2, 21, 5), 'weekday 1 21:05'],
    ['evening', evening, dateAt(new Date(2026, 10, 26, 21, 30)), '2026-11-26 21:30'],
  ])('accepts a matching %s trigger', (_name, plan, trigger, at) => {
    expect(check(plan, trigger)).toEqual({
      id: plan.id,
      status: 'ok',
      scheduledAt: at,
      plannedAt: at,
    });
  });

  it.each([
    ['hour', daily, dailyAt(8, 5)],
    ['minute', daily, dailyAt(21, 6)],
    ['weekday', weekly, weeklyAt(3, 21, 5)],
    ['kind of repeat', daily, weeklyAt(2, 21, 5)],
    ['evening time', evening, dateAt(new Date(2026, 10, 26, 20, 0))],
    ['evening date', evening, dateAt(new Date(2026, 10, 27, 21, 30))],
  ])('flags a planned id with another %s', (_name, plan, trigger) => {
    expect(check(plan, trigger).status).toBe('wrong time');
  });

  it.each([
    ['null', null],
    ['an unknown type', { type: 'calendar', dateComponents: { hour: 8 } }],
    ['missing fields', { type: 'daily', hour: 8 }],
    ['a date with no number', { type: 'date', value: 'soon' }],
    ['a date that is not valid', { type: 'date', value: NaN }],
    ['no object', 'daily'],
  ])('reports time unknown for %s', (_name, trigger) => {
    expect(check(daily, trigger)).toMatchObject({ status: 'time unknown', scheduledAt: null });
  });

  it('flags what is scheduled but not planned, and planned but not scheduled', () => {
    const rows = compareSchedule(
      [{ identifier: 'reminder:old:daily', trigger: dailyAt(8, 0) }],
      [daily],
    );
    expect(rows).toEqual([
      {
        id: 'reminder:old:daily',
        status: 'not in plan',
        scheduledAt: 'every day 08:00',
        plannedAt: null,
      },
      {
        id: 'reminder:read:daily',
        status: 'not scheduled',
        scheduledAt: null,
        plannedAt: 'every day 21:05',
      },
    ]);
  });
});
