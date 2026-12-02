import { fireEvent, screen } from '@testing-library/react-native';
import { addDays } from '@/domain/engine/periods';
import { createAppStore } from '@/state/store';
import { createFakeRepository } from '../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../test/factories';
import { renderWithProviders } from '../../test/renderWithProviders';
import RecapRoute from '../recap/[year]';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}));

describe('recap route', () => {
  it.each(['2024', 'abc'])('shows the kind message for %s and leaves with Done', async (year) => {
    mockParams = { year };
    await renderWithProviders(<RecapRoute />);
    expect(screen.getByText(/no review for this year yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Done'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('passes ?preview=1 through to show the year so far', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ createdOn: '2026-11-26' }),
      makeRevision({ effectiveFrom: '2026-11-26' }),
      null,
    );
    for (let i = 0; i < 5; i++) repo.addLog(makeLog(addDays('2026-11-26', i), 30));
    const store = createAppStore(repo, { now: () => new Date(2026, 10, 30, 21, 0, 0) });
    store.getState().init();
    mockParams = { year: '2026', preview: '1' };
    await renderWithProviders(<RecapRoute />, { store });
    expect(screen.getByText(/Your 2026 in habits/)).toBeOnTheScreen();
  });

  it.each([
    ['sets the shown mark', undefined, true],
    ['with ?preview=1 does not set the shown mark', '1', undefined],
  ])('in season %s', async (_name, preview, shown) => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ createdOn: '2026-01-05' }),
      makeRevision({ effectiveFrom: '2026-01-05' }),
      null,
    );
    for (let i = 0; i < 40; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30));
    const store = createAppStore(repo, { now: () => new Date(2026, 11, 28, 9, 0, 0) });
    store.getState().init();
    mockParams = preview ? { year: '2026', preview } : { year: '2026' };
    await renderWithProviders(<RecapRoute />, { store });
    expect(screen.getByText(/Your 2026 in habits/)).toBeOnTheScreen();
    expect(repo.getSetting('recap.autoShown.2026')).toBe(shown);
  });
});
