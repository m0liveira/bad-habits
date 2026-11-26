import { evaluate } from '@/domain/engine';
import type { ISODate } from '@/domain/types';
import type { Repository } from '@/data/repository';
import { uuid } from '@/lib/uuid';
import { ACTION_FOR, categoryFor } from './plan';

export const NOTIFICATION_TASK = 'bad-habits-notification-action';

/**
 * Logs what a notification's action button stands for: `done` logs the current target
 * (daily minutes) or 1 (check), `plus-one` logs 1 (count). Writes nothing and returns 'ignored' when
 * the habit is gone, not active, not started yet on `today`, the action does not belong to the
 * habit (weekly and monthly minutes have no action), or a `done` habit already met today's target.
 */
export function handleNotificationAction(a: {
  actionId: string;
  habitId: string;
  repo: Repository;
  today: ISODate;
}): 'logged' | 'ignored' {
  const bundle = a.repo.loadAll().find((b) => b.habit.id === a.habitId);
  if (!bundle) return 'ignored';
  const { habit } = bundle;
  if (habit.status !== 'active' || a.today < habit.createdOn) return 'ignored';
  const category = categoryFor(habit);
  if (!category || ACTION_FOR[category] !== a.actionId) return 'ignored';

  const state = evaluate({ ...bundle, today: a.today });
  let value = 1;
  if (a.actionId === 'done') {
    const current = state.current;
    if (current && current.total >= current.target) return 'ignored';
    if (habit.measure === 'minutes') value = state.currentTarget;
  }
  a.repo.addLog({
    id: uuid(),
    habitId: habit.id,
    date: a.today,
    value,
    createdAt: new Date().toISOString(),
  });
  return 'logged';
}
