import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as TaskManager from 'expo-task-manager';
import { NOTIFICATION_TASK } from '../actions';
import '../backgroundTask';

jest.mock('@/data/client', () => ({ db: {} }));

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
});
