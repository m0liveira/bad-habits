import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { db } from '@/data/client';
import { createRepository } from '@/data/repository';
import { todayISO } from '@/lib/clock';
import { makeHabit, makeRevision } from '../../../test/factories';
import { NOTIFICATION_TASK } from '../actions';
import '../backgroundTask';

jest.mock('@/data/client', () => ({
  db: jest
    .requireActual<typeof import('../../../test/testDb')>('../../../test/testDb')
    .createTestDb(),
}));

type TaskBody = (body: { data: unknown; error: unknown; executionInfo: unknown }) => Promise<void>;

const appRoot = join(__dirname, '../../..');

describe('notification background task', () => {
  it('defines the task when its module loads', () => {
    expect(TaskManager.defineTask).toHaveBeenCalledWith(NOTIFICATION_TASK, expect.any(Function));
  });

  it('is loaded by the app entry before expo-router, so a headless start defines it', () => {
    const pkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')) as {
      main: string;
    };
    const entry = readFileSync(join(appRoot, pkg.main), 'utf8');
    const task = entry.indexOf("import './src/notifications/backgroundTask';");
    const router = entry.indexOf("import 'expo-router/entry';");
    expect(task).toBeGreaterThanOrEqual(0);
    expect(router).toBeGreaterThan(task);
  });

  it('logs once from a +1 tap and ignores the same response delivered again', async () => {
    const repo = createRepository(db);
    const today = todayISO(new Date());
    repo.createHabit(
      makeHabit({ id: 'pushups', kind: 'fixed', measure: 'count', createdOn: today }),
      makeRevision({
        habitId: 'pushups',
        effectiveFrom: today,
        finalGoal: null,
        startPercent: null,
        target: 5,
        endless: true,
      }),
      null,
    );
    const body = jest.mocked(TaskManager.defineTask).mock.calls[0][1] as unknown as TaskBody;
    const response = {
      actionIdentifier: 'plus-one',
      notification: {
        date: 1795700000000,
        request: {
          identifier: 'reminder:pushups:daily',
          content: { data: { habitId: 'pushups' } },
        },
      },
    };
    await body({ data: response, error: null, executionInfo: {} });
    await body({ data: response, error: null, executionInfo: {} });
    const logs = repo.loadAll()[0].logs;
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ habitId: 'pushups', date: today, value: 1 });
    // The background log re-plans notifications from the database.
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    // A headless start is not a launch: onboarding is neither shown nor marked seen.
    expect(repo.getSetting('onboarding.seen')).toBeUndefined();
  });
});
