import type { Context } from 'react';
import { screen } from '@testing-library/react-native';
import { hapticSuccess } from '@/lib/feedback';
import { createAppStore } from '@/state/store';
import { HomeScreen } from '@/features/home/HomeScreen';
import { DetailScreen } from '@/features/detail/DetailScreen';
import { dailyLogs, makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';

// Each screen's focus is set per tree through this context.
jest.mock('@/lib/useScreenFocused', () => {
  const react = jest.requireActual<typeof import('react')>('react');
  const ctx = react.createContext(true);
  return { useScreenFocused: () => react.useContext(ctx), FocusContext: ctx };
});
const FocusContext: Context<boolean> = jest.requireMock('@/lib/useScreenFocused').FocusContext;
jest.mock('@/lib/feedback', () => ({
  ...jest.requireActual('@/lib/feedback'),
  hapticSuccess: jest.fn(),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

const clock = { now: () => new Date(2026, 10, 20, 9, 0, 0) };

describe('level-up sheet with Home kept mounted under Detail', () => {
  it('opens one sheet, on the focused screen only', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'h', createdOn: '2026-11-05' }),
      makeRevision({ habitId: 'h', effectiveFrom: '2026-11-05', finalGoal: 30 }),
      null,
    );
    for (const l of dailyLogs('2026-11-05', '2026-11-19', 30, 'h')) repo.addLog(l);
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(
      <>
        <FocusContext.Provider value={false}>
          <HomeScreen />
        </FocusContext.Provider>
        <FocusContext.Provider value={true}>
          <DetailScreen habitId="h" />
        </FocusContext.Provider>
      </>,
      { store },
    );
    expect(screen.getAllByRole('button', { name: 'Keep going' })).toHaveLength(1);
    expect(hapticSuccess).toHaveBeenCalledTimes(1);
  });
});
