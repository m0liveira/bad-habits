import { act, fireEvent, screen } from '@testing-library/react-native';
import { addDays } from '@/domain/engine/periods';
import type { ISODate } from '@/domain/types';
import { createAppStore } from '@/state/store';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { YearInReviewSection } from '../YearInReviewSection';

const mockPush = jest.fn();
let mockPathname = '/settings';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname,
}));

/** A daily habit created Jan 5, 2026, logged for 30 days from each date in `starts`. */
function storeWith(
  starts: ISODate[],
  now = new Date(2027, 11, 28, 9, 0, 0),
  createdOn = '2026-01-05',
) {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ createdOn: createdOn as ISODate }),
    makeRevision({ effectiveFrom: createdOn as ISODate }),
    null,
  );
  for (const start of starts) {
    for (let i = 0; i < 30; i++) repo.addLog(makeLog(addDays(start, i), 30));
  }
  const store = createAppStore(repo, { now: () => now });
  store.getState().init();
  return store;
}

beforeEach(() => {
  mockPush.mockReset();
  mockPathname = '/settings';
});

describe('YearInReviewSection', () => {
  it('shows only the latest year', async () => {
    await renderWithProviders(<YearInReviewSection />, {
      store: storeWith(['2026-01-05', '2027-03-01']),
    });
    expect(screen.getByRole('button', { name: 'Your 2027' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Your 2026' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Your 2027' }));
    expect(mockPush).toHaveBeenCalledWith('/recap/2027');
  });

  it('Earlier years opens the others in place, newest first', async () => {
    const now = new Date(2028, 11, 28, 9, 0, 0);
    await renderWithProviders(<YearInReviewSection />, {
      store: storeWith(['2026-01-05', '2027-03-01', '2028-03-01'], now),
    });
    const toggle = screen.getByRole('button', { name: 'Earlier years' });
    expect(toggle.props.accessibilityState.expanded).toBe(false);
    expect(screen.queryByRole('button', { name: 'Your 2027' })).toBeNull();
    await fireEvent.press(toggle);
    expect(
      screen.getByRole('button', { name: 'Earlier years' }).props.accessibilityState.expanded,
    ).toBe(true);
    const rows = screen.getAllByRole('button', { name: /^Your \d{4}$/ });
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual([
      'Your 2028',
      'Your 2027',
      'Your 2026',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Your 2026' }));
    expect(mockPush).toHaveBeenCalledWith('/recap/2026');
    await fireEvent.press(screen.getByRole('button', { name: 'Earlier years' }));
    expect(screen.queryByRole('button', { name: 'Your 2027' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Your 2026' })).toBeNull();
  });

  it('no Earlier years with one year', async () => {
    await renderWithProviders(<YearInReviewSection />, { store: storeWith(['2026-01-05']) });
    expect(screen.queryByRole('button', { name: 'Earlier years' })).toBeNull();
  });

  it('closes when the person goes to another tab, and stays open after a review', async () => {
    const view = await renderWithProviders(<YearInReviewSection />, {
      store: storeWith(['2026-01-05', '2027-03-01']),
    });
    const open = async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Earlier years' }));
      expect(screen.getByRole('button', { name: 'Your 2026' })).toBeTruthy();
    };
    await open();
    for (const tab of ['/', '/completed']) {
      mockPathname = tab;
      await view.rerender(<YearInReviewSection />);
      mockPathname = '/settings';
      await view.rerender(<YearInReviewSection />);
      expect(screen.queryByRole('button', { name: 'Your 2026' })).toBeNull();
      await open();
    }
    // A review it opened: back on Settings, the years are still open.
    mockPathname = '/recap/2027';
    await view.rerender(<YearInReviewSection />);
    mockPathname = '/settings';
    await view.rerender(<YearInReviewSection />);
    expect(screen.getByRole('button', { name: 'Your 2026' })).toBeTruthy();
  });

  it('starts closed again after the years drop to one and return', async () => {
    const store = storeWith(['2026-01-05', '2027-03-01']);
    await renderWithProviders(<YearInReviewSection />, { store });
    await fireEvent.press(screen.getByRole('button', { name: 'Earlier years' }));
    const { bundles } = store.getState();
    const id = Object.keys(bundles)[0]!;
    const full = bundles[id]!;
    await act(async () => store.setState({ bundles: { [id]: { ...full, logs: [] } } }));
    expect(screen.queryByRole('button', { name: 'Earlier years' })).toBeNull();
    await act(async () => store.setState({ bundles }));
    expect(screen.getByRole('button', { name: 'Earlier years' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Your 2026' })).toBeNull();
  });

  it.each([
    ['2026-12-25', 2025],
    ['2026-12-26', 2026],
    ['2027-01-01', 2026],
  ])('the closing year leads from Dec 26 and through Jan (%s)', async (day, lead) => {
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    await renderWithProviders(<YearInReviewSection />, {
      store: storeWith(['2025-01-05', '2026-01-05'], new Date(y, m - 1, d, 9, 0, 0), '2025-01-05'),
    });
    const rows = screen.getAllByRole('button', { name: /^Your \d{4}$/ });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.props.accessibilityLabel).toBe(`Your ${lead}`);
  });

  it('hides the section when no year has a recap', async () => {
    await renderWithProviders(<YearInReviewSection />, { store: storeWith([]) });
    expect(screen.queryByText('Year in review')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
