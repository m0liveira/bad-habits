import { createAppStore } from '@/state/store';
import { createFakeRepository } from '../../../test/fakeRepository';
import { ASKED_KEY, askOnFirstLaunch } from '../firstLaunch';

function setup() {
  const repo = createFakeRepository();
  const store = createAppStore(repo, { now: () => new Date(2026, 10, 28, 9, 0, 0) });
  store.getState().init();
  return { repo, store };
}

describe('askOnFirstLaunch', () => {
  it('asks once and keeps the evening check on when allowed', async () => {
    const { repo, store } = setup();
    const ask = jest.fn(async () => true);
    await askOnFirstLaunch(store, repo, ask);
    await askOnFirstLaunch(store, repo, ask);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(repo.getSetting(ASKED_KEY)).toBe(true);
    expect(store.getState().settings.eveningCheck.enabled).toBe(true);
  });

  it('turns the evening check off when notifications are not allowed', async () => {
    const { repo, store } = setup();
    await askOnFirstLaunch(store, repo, async () => false);
    expect(store.getState().settings.eveningCheck).toEqual({ enabled: false, time: '21:30' });
  });

  it('turns the evening check on when allowed', async () => {
    const { repo, store } = setup();
    store.getState().setSetting('eveningCheck', { enabled: false, time: '20:00' });
    await askOnFirstLaunch(store, repo, async () => true);
    expect(store.getState().settings.eveningCheck).toEqual({ enabled: true, time: '20:00' });
  });

  it('does not ask again after a previous launch asked', async () => {
    const { repo, store } = setup();
    repo.setSetting(ASKED_KEY, true);
    const ask = jest.fn(async () => false);
    await askOnFirstLaunch(store, repo, ask);
    expect(ask).not.toHaveBeenCalled();
    expect(store.getState().settings.eveningCheck.enabled).toBe(true);
  });
});
