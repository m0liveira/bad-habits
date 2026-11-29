import { evaluate } from '@/domain/engine';
import type { Habit, Revision } from '@/domain/types';
import type { Repository } from '@/data/repository';
import { createFakeRepository } from '../../../test/fakeRepository';
import { dailyLogs, makeHabit, makeLog, makeRevision } from '../../../test/factories';
import { handleNotificationAction } from '../actions';

const today = '2026-11-26';

function seed(habit: Partial<Habit>, revision: Partial<Revision> = {}): Repository {
  const repo = createFakeRepository();
  const h = makeHabit(habit);
  repo.createHabit(
    h,
    makeRevision({ habitId: h.id, effectiveFrom: h.createdOn, ...revision }),
    null,
  );
  return repo;
}

const logsOf = (repo: Repository, id: string) =>
  repo.loadAll().find((b) => b.habit.id === id)?.logs ?? [];

describe('handleNotificationAction', () => {
  it('logs the current target for a minutes habit', () => {
    const repo = seed({ id: 'read', createdOn: '2026-11-01' });
    // 14 good days at 6 min level up to 12; then keep meeting 12.
    for (const l of dailyLogs('2026-11-01', '2026-11-14', 6, 'read')) repo.addLog(l);
    for (const l of dailyLogs('2026-11-15', '2026-11-25', 12, 'read')) repo.addLog(l);
    const [bundle] = repo.loadAll();
    expect(evaluate({ ...bundle, today }).currentTarget).toBe(12);

    expect(handleNotificationAction({ actionId: 'done', habitId: 'read', repo, today })).toBe(
      'logged',
    );
    const todays = logsOf(repo, 'read').filter((l) => l.date === today);
    expect(todays).toHaveLength(1);
    expect(todays[0]).toMatchObject({ habitId: 'read', date: today, value: 12 });
    expect(todays[0].id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('logs 1 for a check habit and ignores a second done the same day', () => {
    const repo = seed(
      { id: 'walk', measure: 'check', kind: 'fixed', createdOn: '2026-11-20' },
      { finalGoal: null, startPercent: null, target: 1, endless: true },
    );
    expect(handleNotificationAction({ actionId: 'done', habitId: 'walk', repo, today })).toBe(
      'logged',
    );
    expect(handleNotificationAction({ actionId: 'done', habitId: 'walk', repo, today })).toBe(
      'ignored',
    );
    expect(logsOf(repo, 'walk').map((l) => l.value)).toEqual([1]);
  });

  it('ignores a check that was already logged in the app', () => {
    const repo = seed(
      { id: 'walk', measure: 'check', kind: 'fixed', createdOn: '2026-11-20' },
      { finalGoal: null, startPercent: null, target: 1, endless: true },
    );
    repo.addLog(makeLog(today, 1, 'walk'));
    expect(handleNotificationAction({ actionId: 'done', habitId: 'walk', repo, today })).toBe(
      'ignored',
    );
    expect(logsOf(repo, 'walk')).toHaveLength(1);
  });

  it('logs 1 for plus-one on a count habit, every time', () => {
    const repo = seed({ id: 'push', measure: 'count', createdOn: '2026-11-20' });
    handleNotificationAction({ actionId: 'plus-one', habitId: 'push', repo, today });
    handleNotificationAction({ actionId: 'plus-one', habitId: 'push', repo, today });
    expect(logsOf(repo, 'push').map((l) => l.value)).toEqual([1, 1]);
  });

  it('ignores a deleted habit', () => {
    const repo = seed({ id: 'read' });
    repo.deleteHabit('read');
    expect(handleNotificationAction({ actionId: 'done', habitId: 'read', repo, today })).toBe(
      'ignored',
    );
    expect(repo.loadAll()).toEqual([]);
  });

  it.each(['archived', 'completed'] as const)('ignores a %s habit', (status) => {
    const repo = seed({ id: 'read', status });
    expect(handleNotificationAction({ actionId: 'done', habitId: 'read', repo, today })).toBe(
      'ignored',
    );
    expect(logsOf(repo, 'read')).toEqual([]);
  });

  it('ignores a date before the habit was created', () => {
    const repo = seed({ id: 'read', createdOn: '2026-11-27' });
    expect(handleNotificationAction({ actionId: 'done', habitId: 'read', repo, today })).toBe(
      'ignored',
    );
    expect(logsOf(repo, 'read')).toEqual([]);
  });

  it('ignores an unknown action and an action that does not fit the measure', () => {
    const repo = seed({ id: 'read' });
    expect(handleNotificationAction({ actionId: 'snooze', habitId: 'read', repo, today })).toBe(
      'ignored',
    );
    expect(handleNotificationAction({ actionId: 'plus-one', habitId: 'read', repo, today })).toBe(
      'ignored',
    );
    expect(logsOf(repo, 'read')).toEqual([]);
  });

  it('ignores done on a money or cut_down habit', () => {
    const money = seed({ id: 'save', measure: 'money' }, { finalGoal: 5000 });
    expect(
      handleNotificationAction({ actionId: 'done', habitId: 'save', repo: money, today }),
    ).toBe('ignored');
    const phone = seed(
      { id: 'phone', kind: 'cut_down' },
      { finalGoal: null, startPercent: null, baseline: 120, limit: 30 },
    );
    expect(
      handleNotificationAction({ actionId: 'done', habitId: 'phone', repo: phone, today }),
    ).toBe('ignored');
  });

  it.each(['week', 'month'] as const)('ignores done on a %s minutes habit', (period) => {
    const repo = seed({ id: 'read', period }, { finalGoal: 300 });
    expect(handleNotificationAction({ actionId: 'done', habitId: 'read', repo, today })).toBe(
      'ignored',
    );
    expect(logsOf(repo, 'read')).toEqual([]);
  });
});
