import { addDays } from '@/domain/engine';
import type { Habit, Revision } from '@/domain/types';
import { db } from '@/data/client';
import { createRepository } from '@/data/repository';
import { uuid } from '@/lib/uuid';
import type { AppState } from '@/state/store';

/**
 * Dev only (reached from the gallery): writes one habit that has just levelled up and one that
 * has just finished, with history back-dated so the engine reaches those moments, then reloads.
 */
export function seedMoments(store: { getState(): AppState }): void {
  const repo = createRepository(db);
  const today = store.getState().today;
  const seed = (name: string, icon: string, daysAgo: number, why: string): void => {
    const habit: Habit = {
      id: uuid(),
      name,
      icon,
      unit: null,
      unitOne: null,
      kind: 'build_up',
      measure: 'minutes',
      period: 'day',
      weekStart: 1,
      why,
      identity: null,
      createdOn: addDays(today, -daysAgo),
      status: 'active',
      sortOrder: 90,
    };
    const revision: Revision = {
      id: uuid(),
      habitId: habit.id,
      effectiveFrom: habit.createdOn,
      finalGoal: 30,
      startPercent: 20,
      startTarget: null,
      baseline: null,
      limit: null,
      target: null,
      finalTotal: null,
      endless: false,
    };
    repo.createHabit(habit, revision, null);
    for (let i = daysAgo; i >= 1; i--) {
      const date = addDays(today, -i);
      repo.addLog({
        id: uuid(),
        habitId: habit.id,
        date,
        value: 30,
        createdAt: `${date}T12:00:00.000Z`,
      });
    }
  };
  seed('Seed: just levelled up', 'sprout', 15, 'To see the level-up sheet');
  seed('Seed: just finished', 'sparkles', 90, 'To see the finish screen');
  store.getState().init();
}
