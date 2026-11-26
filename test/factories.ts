import type { Habit, Revision } from '@/domain/types';

export function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    name: 'Read',
    emoji: '📚',
    kind: 'build_up',
    measure: 'minutes',
    period: 'day',
    weekStart: 1,
    why: null,
    identity: null,
    createdOn: '2026-11-01',
    status: 'active',
    sortOrder: 0,
    ...overrides,
  };
}

export function makeRevision(overrides: Partial<Revision> = {}): Revision {
  return {
    id: 'rev-1',
    habitId: 'habit-1',
    effectiveFrom: '2026-11-01',
    finalGoal: 30,
    startPercent: 20,
    startTarget: null,
    baseline: null,
    limit: null,
    target: null,
    finalTotal: null,
    endless: false,
    ...overrides,
  };
}
