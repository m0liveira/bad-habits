import { createElement } from 'react';
import { act } from '@testing-library/react-native';
import { Linking } from 'react-native';
import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { addDays } from '@/domain/engine/periods';
import { createAppStore, type AppState } from '@/state/store';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { autoOpenYear, autoShownKey } from '../autoOpen';
import { useRecapAutoOpen } from '../useRecapAutoOpen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (url: string) => mockPush(url) } }));

const clock = { now: () => new Date(2026, 11, 28, 9, 0, 0) };

/** A daily habit created Jan 5, 2026, logged on `days` days from then. */
function setup(days = 40): { repo: Repository; store: StoreApi<AppState> } {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ createdOn: '2026-01-05' }),
    makeRevision({ effectiveFrom: '2026-01-05' }),
    null,
  );
  for (let i = 0; i < days; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30));
  const store = createAppStore(repo, clock);
  store.getState().init();
  return { repo, store };
}

function Probe(p: { store: StoreApi<AppState>; repo: Repository }) {
  useRecapAutoOpen(p.store, p.repo);
  return null;
}

async function mount(store: StoreApi<AppState>, repo: Repository) {
  await renderWithProviders(createElement(Probe, { store, repo }), { store });
  // Let getInitialURL resolve.
  await act(async () => undefined);
}

let initialURL: string | null = null;
beforeEach(() => {
  mockPush.mockReset();
  initialURL = null;
  jest.spyOn(Linking, 'getInitialURL').mockImplementation(async () => initialURL);
});
afterEach(() => jest.restoreAllMocks());

describe('autoOpenYear', () => {
  it('opens the closing year from Dec 26 to Jan 31', () => {
    expect(autoOpenYear('2026-12-25')).toBeNull();
    expect(autoOpenYear('2026-12-26')).toBe(2026);
    expect(autoOpenYear('2026-12-31')).toBe(2026);
    expect(autoOpenYear('2027-01-01')).toBe(2026);
    expect(autoOpenYear('2027-01-31')).toBe(2026);
    expect(autoOpenYear('2027-02-01')).toBeNull();
    expect(autoOpenYear('2026-06-15')).toBeNull();
  });

  it('names the key per year', () => {
    expect(autoShownKey(2026)).toBe('recap.autoShown.2026');
  });
});

describe('useRecapAutoOpen', () => {
  it('auto-opens once and marks shown when opened, not when finished', async () => {
    const { repo, store } = setup();
    const keyAtPush: unknown[] = [];
    mockPush.mockImplementation(() => keyAtPush.push(repo.getSetting(autoShownKey(2026))));
    await mount(store, repo);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
    expect(keyAtPush).toEqual([true]);

    await mount(store, repo);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('does not auto-open over a share link', async () => {
    initialURL = 'badhabits://share?h=eyJ2IjoxfQ';
    const { repo, store } = setup();
    await mount(store, repo);
    expect(mockPush).not.toHaveBeenCalled();
    expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
  });

  it('does not auto-open a year without a recap', async () => {
    const { repo, store } = setup(13);
    await mount(store, repo);
    expect(mockPush).not.toHaveBeenCalled();
    expect(repo.getSetting(autoShownKey(2026))).toBeUndefined();
  });
});
