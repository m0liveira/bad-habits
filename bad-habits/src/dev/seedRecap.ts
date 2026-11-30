import { addDays, compareISO, parseISO } from '@/domain/engine';
import type { Habit, ISODate, Revision } from '@/domain/types';
import { db } from '@/data/client';
import { createRepository } from '@/data/repository';
import { uuid } from '@/lib/uuid';
import type { AppState } from '@/state/store';

/**
 * Dev only (reached from the gallery): writes a reading habit created on Jan 1 of last year,
 * logged on about 200 days last year and 40 this year, and a cut-down coffee habit beside it,
 * so last year has a full review. Then reloads.
 */
export function seedRecap(store: { getState(): AppState }): void {
  const repo = createRepository(db);
  const today = store.getState().today;
  const year = parseISO(today).y;
  const start: ISODate = `${year - 1}-01-01`;
  const thisYear: ISODate = `${year}-01-01`;

  const habit = (
    fields: Pick<Habit, 'name' | 'icon' | 'kind' | 'measure' | 'unit' | 'unitOne'>,
  ): Habit => ({
    id: uuid(),
    ...fields,
    period: 'day',
    weekStart: 1,
    why: 'To see the year in review',
    identity: null,
    createdOn: start,
    status: 'active',
    sortOrder: 95,
  });
  const revision = (habitId: string, fields: Partial<Revision>): Revision => ({
    id: uuid(),
    habitId,
    effectiveFrom: start,
    finalGoal: null,
    startPercent: null,
    startTarget: null,
    baseline: null,
    limit: null,
    target: null,
    finalTotal: null,
    endless: false,
    ...fields,
  });
  const log = (habitId: string, date: ISODate, value: number): void =>
    repo.addLog({ id: uuid(), habitId, date, value, createdAt: `${date}T12:00:00.000Z` });

  const reading = habit({
    name: 'Seed: reading',
    icon: 'book-open',
    kind: 'build_up',
    measure: 'minutes',
    unit: null,
    unitOne: null,
  });
  repo.createHabit(reading, revision(reading.id, { finalGoal: 30, startPercent: 20 }), null);
  const coffee = habit({
    name: 'Seed: coffee',
    icon: 'coffee',
    kind: 'cut_down',
    measure: 'count',
    unit: 'cups',
    unitOne: 'cup',
  });
  repo.createHabit(coffee, revision(coffee.id, { baseline: 4, limit: 2 }), null);

  // Last year: five days in every nine (about 200), with a longer run in the spring.
  // This year: every third day from Jan 1, 40 days at most, never today or later.
  let thisYearDays = 0;
  for (let i = 0, d = start; compareISO(d, today) < 0; i++, d = addDays(d, 1)) {
    const lastYear = compareISO(d, thisYear) < 0;
    const logged = lastYear ? i % 9 < 5 || (i >= 90 && i < 130) : i % 3 === 0 && thisYearDays < 40;
    if (logged) {
      log(reading.id, d, 10 + (i % 4) * 5);
      if (!lastYear) thisYearDays++;
    }
    if (lastYear && i % 2 === 0) log(coffee.id, d, 1 + (i % 3));
  }
  store.getState().init();
}
