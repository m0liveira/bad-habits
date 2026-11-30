import { fireEvent, screen } from '@testing-library/react-native';
import { addDays } from '@/domain/engine/periods';
import type { ISODate } from '@/domain/types';
import { createAppStore } from '@/state/store';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { YearInReviewSection } from '../YearInReviewSection';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

/** A daily habit created Jan 5, 2026, logged for 30 days from each date in `starts`. */
function storeWith(starts: ISODate[]) {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ createdOn: '2026-01-05' }),
    makeRevision({ effectiveFrom: '2026-01-05' }),
    null,
  );
  for (const start of starts) {
    for (let i = 0; i < 30; i++) repo.addLog(makeLog(addDays(start, i), 30));
  }
  const store = createAppStore(repo, { now: () => new Date(2027, 11, 28, 9, 0, 0) });
  store.getState().init();
  return store;
}

beforeEach(() => mockPush.mockReset());

describe('YearInReviewSection', () => {
  it('lists years with a recap newest first and opens one', async () => {
    await renderWithProviders(<YearInReviewSection />, {
      store: storeWith(['2026-01-05', '2027-03-01']),
    });
    const rows = screen.getAllByRole('button', { name: /^Your \d{4}$/ });
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual(['Your 2027', 'Your 2026']);
    await fireEvent.press(screen.getByRole('button', { name: 'Your 2026' }));
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
  });

  it('hides the section when no year has a recap', async () => {
    await renderWithProviders(<YearInReviewSection />, { store: storeWith([]) });
    expect(screen.queryByText('Year in review')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
