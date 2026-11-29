import { fireEvent, screen } from '@testing-library/react-native';
import type { StoreApi } from 'zustand';
import { emptyDraft, type HabitDraft } from '@/domain/habitForm';
import { shareLink } from '@/features/share/sharePayload';
import { createAppStore, type AppState } from '@/state/store';
import { createFakeRepository } from '../../test/fakeRepository';
import { renderWithProviders } from '../../test/renderWithProviders';
import ShareRoute from '../share';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, canGoBack: mockCanGoBack }),
  useLocalSearchParams: () => mockParams,
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };
const PREFIX = 'badhabits://share?h=';
const paramOf = (draft: HabitDraft): string => shareLink(draft).slice(PREFIX.length);

const draft: HabitDraft = {
  ...emptyDraft,
  name: 'Read',
  icon: 'book-open',
  why: 'So I finish my books',
  finalGoal: 30,
  startPercent: 20,
};

function emptyStore(): StoreApi<AppState> {
  const store = createAppStore(createFakeRepository(), clock);
  store.getState().init();
  return store;
}

const habits = (store: StoreApi<AppState>) =>
  Object.values(store.getState().bundles).map((b) => b.habit);

beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack.mockReturnValue(true);
});

describe('share route', () => {
  it('opens the New habit form prefilled from a link', async () => {
    mockParams = { h: paramOf(draft) };
    const store = emptyStore();
    // The receiver's own week start applies, not the sender's.
    store.getState().setSetting('weekStart', 0);
    await renderWithProviders(<ShareRoute />, { store });
    expect(screen.getByText('New habit')).toBeOnTheScreen();
    expect(screen.getByLabelText('Name').props.value).toBe('Read');
    expect(screen.getByLabelText('Final goal').props.value).toBe('30');
    expect(screen.getByText('6 → 12 → 18 → 24 → 30 min/day')).toBeOnTheScreen();
    expect(habits(store)).toHaveLength(0);

    await fireEvent.press(screen.getByLabelText('Save'));
    const saved = habits(store);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: 'Read', why: 'So I finish my books', weekStart: 0 });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes to Today after saving a link opened while the app was closed', async () => {
    mockParams = { h: paramOf(draft) };
    mockCanGoBack.mockReturnValue(false);
    const store = emptyStore();
    await renderWithProviders(<ShareRoute />, { store });
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(habits(store)).toHaveLength(1);
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it.each([
    [
      'a reminder time out of range',
      { reminder: { ...draft.reminder, enabled: true, time: '99:99' } },
      'Pick a time like 21:00.',
    ],
    [
      'a goal above the cap',
      { finalGoal: 99999 },
      "That's more than the app can track. Try a smaller number.",
    ],
  ])('checks a shared habit with %s before saving', async (_case, over, message) => {
    mockParams = { h: paramOf({ ...draft, ...over }) };
    const store = emptyStore();
    await renderWithProviders(<ShareRoute />, { store });
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(habits(store)).toHaveLength(0);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('explains a damaged link', async () => {
    mockParams = { h: '%%%' };
    await renderWithProviders(<ShareRoute />, { store: emptyStore() });
    expect(screen.getByText("This link couldn't be read. Ask for a new one.")).toBeOnTheScreen();
    expect(screen.queryByLabelText('Name')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Go to Today'));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('explains a link without a habit', async () => {
    mockParams = {};
    await renderWithProviders(<ShareRoute />, { store: emptyStore() });
    expect(screen.getByText("This link couldn't be read. Ask for a new one.")).toBeOnTheScreen();
  });
});
