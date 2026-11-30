import type { TFunction } from 'i18next';
import { addDays, type HabitState } from '@/domain/engine';
import { emptyDraft, implementationIntention } from '@/domain/habitForm';
import type { Habit, ISODate, Weekday } from '@/domain/types';
import type { HabitBundle } from '@/data/repository';
import type { AppSettings } from '@/state/store';

export type CategoryId = 'log-check' | 'log-count' | 'log-minutes';
export type ActionId = 'done' | 'plus-one';

export type PlannedNotification =
  | {
      kind: 'reminder';
      id: `reminder:${string}:${number | 'daily'}`;
      habitId: string;
      /** Null when every day is chosen: one daily trigger instead of seven (iOS keeps only 64). */
      weekday: Weekday | null;
      hour: number;
      minute: number;
      title: string;
      body: string;
      categoryId: CategoryId | null;
      /** Where a plain tap should land, when it is not just the app's home. */
      url: string | null;
    }
  | {
      kind: 'evening';
      id: `evening:${ISODate}`;
      date: ISODate;
      hour: number;
      minute: number;
      count: number;
      title: string;
      body: string;
    };

/** How many days ahead the evening check is scheduled, today included. */
const EVENING_DAYS = 7;
const EVERY_DAY = 0b1111111;

/**
 * The one-tap log action a habit's notification offers. Money, cut-down and weekly or monthly
 * minutes habits have none: one tap must never log a whole week's or month's target.
 */
export function categoryFor(habit: Habit): CategoryId | null {
  if (habit.kind === 'cut_down') return null;
  if (habit.measure === 'check') return 'log-check';
  if (habit.measure === 'minutes') return habit.period === 'day' ? 'log-minutes' : null;
  if (habit.measure === 'count') return 'log-count';
  return null;
}

/** Habits whose reminder tap opens the amount entry, because they have no one-tap action. */
const opensAmountEntry = (habit: Habit): boolean =>
  habit.measure === 'money' ||
  (habit.measure === 'minutes' && habit.kind !== 'cut_down' && habit.period !== 'day');

export const ACTION_FOR: Record<CategoryId, ActionId> = {
  'log-check': 'done',
  'log-minutes': 'done',
  'log-count': 'plus-one',
};

const parseTime = (time: string): { hour: number; minute: number } => {
  const [hour, minute] = time.split(':').map(Number);
  return { hour, minute };
};

/** Daily habits the evening check counts: active build-up and fixed ones. */
const countsForEvening = (b: HabitBundle): boolean =>
  b.habit.status === 'active' && b.habit.period === 'day' && b.habit.kind !== 'cut_down';

function reminderEntries(b: HabitBundle, t: TFunction): PlannedNotification[] {
  const { habit, reminder } = b;
  if (habit.status !== 'active' || !reminder?.enabled) return [];
  const intention = implementationIntention({
    ...emptyDraft,
    name: habit.name,
    reminder: { ...emptyDraft.reminder, ...reminder, whenWhere: reminder.whenWhere ?? '' },
  });
  const body = intention?.whenWhere
    ? t('form.intention', { ...intention, whenWhere: ` ${intention.whenWhere}` })
    : habit.name;
  const shared = {
    kind: 'reminder' as const,
    habitId: habit.id,
    ...parseTime(reminder.time),
    title: t('notifications.reminderTitle', { name: habit.name }),
    body,
    categoryId: categoryFor(habit),
    url: opensAmountEntry(habit) ? `/habit/${habit.id}?log=1` : null,
  };
  if ((reminder.daysMask & EVERY_DAY) === EVERY_DAY) {
    return [{ ...shared, id: `reminder:${habit.id}:daily`, weekday: null }];
  }
  const entries: PlannedNotification[] = [];
  for (let weekday = 0 as Weekday; weekday <= 6; weekday = (weekday + 1) as Weekday) {
    if ((reminder.daysMask & (1 << weekday)) === 0) continue;
    entries.push({ ...shared, id: `reminder:${habit.id}:${weekday}`, weekday });
  }
  return entries;
}

interface PlanInput {
  bundles: HabitBundle[];
  states: Record<string, HabitState>;
  settings: AppSettings;
  today: ISODate;
  now: Date;
}

/** How many counted habits are still open today. */
const leftToday = (a: PlanInput): number =>
  a.bundles.filter(countsForEvening).filter((b) => {
    const current = a.states[b.habit.id]?.current;
    return !current || current.total < current.target;
  }).length;

const beforeEveningTime = (a: PlanInput): boolean => {
  const { hour, minute } = parseTime(a.settings.eveningCheck.time);
  return a.now.getHours() * 60 + a.now.getMinutes() < hour * 60 + minute;
};

const eveningId = (date: ISODate): `evening:${ISODate}` => `evening:${date}`;

/**
 * The id of today's evening check when its time has passed and it still has something to say, so
 * one that Android has not delivered yet should be left to arrive. Null otherwise. The plan itself
 * cannot hold it: a time in the past can no longer be scheduled.
 */
export function dueEveningId(a: PlanInput): string | null {
  const due = a.settings.eveningCheck.enabled && !beforeEveningTime(a) && leftToday(a) > 0;
  return due ? eveningId(a.today) : null;
}

function eveningEntries(a: PlanInput & { t: TFunction }): PlannedNotification[] {
  const { enabled, time } = a.settings.eveningCheck;
  if (!enabled) return [];
  const daily = a.bundles.filter(countsForEvening);
  const { hour, minute } = parseTime(time);

  const entries: PlannedNotification[] = [];
  for (let i = 0; i < EVENING_DAYS; i++) {
    const date = addDays(a.today, i);
    // Later days have nothing logged yet, so every counted habit is still left.
    const count = i === 0 ? (beforeEveningTime(a) ? leftToday(a) : 0) : daily.length;
    if (count === 0) continue;
    entries.push({
      kind: 'evening',
      id: eveningId(date),
      date,
      hour,
      minute,
      count,
      title: a.t('notifications.eveningCheckTitle'),
      body: a.t('notifications.eveningCheck', { count }),
    });
  }
  return entries;
}

/** Every notification the app should have scheduled right now, derived from state alone. */
export function planNotifications(a: PlanInput & { t: TFunction }): PlannedNotification[] {
  return [...a.bundles.flatMap((b) => reminderEntries(b, a.t)), ...eveningEntries(a)];
}
