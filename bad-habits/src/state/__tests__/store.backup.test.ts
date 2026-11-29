import * as service from '@/backup/backupService';
import { snapshot } from '@/backup/backupFile';
import { makeHabit, makeRevision } from '../../../test/factories';
import { createFakeRepository } from '../../../test/fakeRepository';
import { createAppStore } from '../store';

jest.mock('@/backup/backupService');

const clock = { now: () => new Date(2026, 10, 29, 9) };

describe('store.applyBackup', () => {
  it('reloads the store from the replaced data', async () => {
    const other = createFakeRepository();
    other.createHabit(
      makeHabit({ id: 'from-backup' }),
      makeRevision({ habitId: 'from-backup' }),
      null,
    );
    const file = snapshot(other, clock.now());

    const repo = createFakeRepository();
    repo.createHabit(makeHabit({ id: 'old' }), makeRevision({ habitId: 'old' }), null);
    jest.mocked(service.applyBackup).mockImplementation(async (r, f) => {
      r.replaceAll(f.data);
      return { savedPrevious: true };
    });
    const store = createAppStore(repo, clock);
    store.getState().init();
    expect(Object.keys(store.getState().bundles)).toEqual(['old']);

    expect(await store.getState().applyBackup(file)).toEqual({ savedPrevious: true });

    expect(Object.keys(store.getState().bundles)).toEqual(['from-backup']);
  });
});
