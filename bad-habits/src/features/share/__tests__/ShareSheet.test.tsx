import { Share } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import { createAppStore, type AppState } from '@/state/store';
import { makeHabit, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { ShareSheet } from '../ShareSheet';

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };
const SCAN = "Scan with your phone's camera to add this habit in Bad Habits";
const TOO_LONG = 'This habit has too much text for a QR code. Send the link instead.';

function storeWith(why: string): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', name: 'Read', why }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

let share: jest.SpyInstance;
beforeEach(() => {
  share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
});
afterEach(() => share.mockRestore());

describe('ShareSheet', () => {
  it('shows a QR code and a Send link button', async () => {
    await renderWithProviders(<ShareSheet habitId="read" open onClose={() => {}} />, {
      store: storeWith('So I finish my books'),
    });
    expect(screen.getByText('Read')).toBeOnTheScreen();
    expect(screen.getByTestId('share-qr')).toBeOnTheScreen();
    expect(screen.getByText(SCAN)).toBeOnTheScreen();
    expect(screen.queryByText(TOO_LONG)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Send link'));
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].message).toMatch(/^badhabits:\/\/share\?h=/);
  });

  it('offers only the link when the text is too long', async () => {
    await renderWithProviders(<ShareSheet habitId="read" open onClose={() => {}} />, {
      store: storeWith('w'.repeat(2000)),
    });
    expect(screen.queryByTestId('share-qr')).toBeNull();
    expect(screen.queryByText(SCAN)).toBeNull();
    expect(screen.getByText(TOO_LONG)).toBeOnTheScreen();
    expect(screen.getByLabelText('Send link')).toBeOnTheScreen();
  });

  it('shows nothing while closed', async () => {
    await renderWithProviders(<ShareSheet habitId="read" open={false} onClose={() => {}} />, {
      store: storeWith('Calm'),
    });
    expect(screen.queryByTestId('sheet')).toBeNull();
  });
});
