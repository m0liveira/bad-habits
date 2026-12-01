import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import type { StoreApi } from 'zustand';
import { emptyDraft } from '@/domain/habitForm';
import { palettes } from '@/theme/tokens';
import { selectHomeSections } from '@/state/selectors';
import { createAppStore, type AppState } from '@/state/store';
import { makeDecision, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import CreateHabitScreen from '../../../../app/habit/new';
import { HabitFormScreen } from '../HabitFormScreen';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function emptyStore(): StoreApi<AppState> {
  const store = createAppStore(createFakeRepository(), clock);
  store.getState().init();
  return store;
}

function seededStore(): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', name: 'Read', createdOn: '2026-11-20' }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

function storeWithIdentity(identity: string): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', name: 'Read', icon: 'book-open', identity }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

const IDENTITY = 'Identity, I am someone who';

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

const granted = { status: 'granted', granted: true } as never;
afterEach(() => {
  // Tests may override the permission answers; put back the granted defaults.
  jest.mocked(Notifications.getPermissionsAsync).mockReset().mockResolvedValue(granted);
  jest.mocked(Notifications.requestPermissionsAsync).mockReset().mockResolvedValue(granted);
});

describe('HabitFormScreen', () => {
  it('previews the ladder live', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    expect(screen.getByText('6 → 12 → 18 → 24 → 30 min/day')).toBeOnTheScreen();
    expect(screen.getByText('Level up every 14 good days · ~12 weeks')).toBeOnTheScreen();
  });

  it('offers day, week and month for a yes/no habit, with no target and no until choice', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Fixed'));
    await fireEvent.press(screen.getByLabelText('Yes/No'));
    expect(screen.getByLabelText('Day')).toBeOnTheScreen();
    expect(screen.getByLabelText('Week')).toBeOnTheScreen();
    expect(screen.getByLabelText('Month')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Target')).toBeNull();
    expect(screen.queryByLabelText('Until when')).toBeNull();
    expect(screen.queryByLabelText('Final total')).toBeNull();
  });

  it('creates a weekly yes/no habit', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Call mum');
    await fireEvent.press(screen.getByLabelText('Fixed'));
    await fireEvent.press(screen.getByLabelText('Yes/No'));
    await fireEvent.press(screen.getByLabelText('Week'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const [bundle] = Object.values(store.getState().bundles);
    expect(bundle.habit).toMatchObject({ measure: 'check', period: 'week' });
    expect(bundle.revisions[0]).toMatchObject({ target: 1, endless: true, finalTotal: null });
  });

  it('previews a yes/no habit', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Fixed'));
    await fireEvent.press(screen.getByLabelText('Yes/No'));
    await fireEvent.press(screen.getByLabelText('Week'));
    expect(screen.getByText('Once a week')).toBeOnTheScreen();
    expect(screen.getByText('No end date.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Day'));
    expect(screen.getByText('Once a day')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Month'));
    expect(screen.getByText('Once a month')).toBeOnTheScreen();
  });

  it('keeps a typed target when switching to Yes/No and back', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Fixed'));
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(screen.getByLabelText('Target'), '5');
    await fireEvent.press(screen.getByLabelText('Yes/No'));
    await fireEvent.press(screen.getByLabelText('Count'));
    expect(screen.getByLabelText('Target').props.value).toBe('5');
  });

  it('shows the name error after blur', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    const name = screen.getByLabelText('Name');
    await fireEvent.changeText(name, 'Read');
    await fireEvent.changeText(name, '');
    await fireEvent(name, 'blur');
    expect(screen.getByText('Give your habit a name.')).toBeOnTheScreen();
  });

  it('renders the implementation intention sentence', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.press(screen.getByLabelText('Yes'));
    await fireEvent.changeText(screen.getByLabelText('At'), '21:00');
    await fireEvent.changeText(
      screen.getByLabelText('When and where'),
      'after dinner, on the couch',
    );
    expect(screen.getByText('I will read at 21:00 after dinner, on the couch.')).toBeOnTheScreen();
  });

  it('fits seven day toggles in 320dp while keeping 48dp touch targets', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Yes'));
    const toggles = screen.getAllByRole('checkbox');
    expect(toggles).toHaveLength(7);
    const style = Object.assign({}, ...[toggles[0].props.style].flat(Infinity).filter(Boolean));
    // 7 circles + 6 gaps of 8dp inside a 320dp screen with 20dp gutters.
    expect(7 * style.width + 6 * 8).toBeLessThanOrEqual(280);
    expect(style.width + 2 * toggles[0].props.hitSlop).toBeGreaterThanOrEqual(48);
  });

  it('asks for notification permission when the reminder is turned on', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    const request = jest.mocked(Notifications.requestPermissionsAsync);
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({
      status: 'undetermined',
      granted: false,
      canAskAgain: true,
    } as never);
    await fireEvent.press(screen.getByLabelText('Yes'));
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Notifications are off/)).toBeNull();
  });

  it('keeps the reminder on and explains how to allow notifications when denied', async () => {
    const denied = { status: 'denied', granted: false, canAskAgain: false } as never;
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(denied);
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Yes'));
    expect(
      await screen.findByText(
        "Notifications are off for Bad Habits. You can turn them on in your phone's settings, under Apps.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('At')).toBeOnTheScreen();
  });

  it('creates the habit and goes back', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.press(screen.getByRole('radio', { name: 'Book' }));
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const habits = Object.values(store.getState().bundles);
    expect(habits).toHaveLength(1);
    expect(habits[0].revisions[0].finalGoal).toBe(30);
    expect(habits[0].habit.icon).toBe('book-open');
    expect(mockBack).toHaveBeenCalled();
  });

  it('reveals errors and announces them instead of saving an invalid draft', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(Object.keys(store.getState().bundles)).toHaveLength(0);
    expect(screen.getByText('Give your habit a name.')).toBeOnTheScreen();
    expect(screen.getByText('Enter a goal above zero.')).toBeOnTheScreen();
    expect(screen.queryByText('Pick an icon for your habit.')).toBeNull();
    expect(announce).toHaveBeenCalledWith('A few fields need a look.');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('shows kind, measure and period read-only when editing', async () => {
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, {
      store: seededStore(),
    });
    expect(screen.getAllByText('To change this, create a new habit.')).toHaveLength(3);
    expect(screen.queryByLabelText('Build up')).toBeNull();
    expect(screen.getByLabelText('Name').props.value).toBe('Read');
  });

  it('confirms delete in the app dialog', async () => {
    const store = seededStore();
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    const dialog = () => within(screen.getByTestId('confirm-modal'));
    expect(dialog().getByText('Delete this habit?')).toBeOnTheScreen();
    await fireEvent.press(dialog().getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Delete this habit?')).toBeNull();
    expect(store.getState().bundles.read).toBeDefined();
    expect(mockReplace).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await fireEvent.press(dialog().getByRole('button', { name: 'Delete' }));
    expect(store.getState().bundles.read).toBeUndefined();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('saves with the question mark icon', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    expect(screen.queryByLabelText('Icon, required')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByText('Pick an icon for your habit.')).toBeNull();
    const [bundle] = Object.values(store.getState().bundles);
    expect(bundle.habit.icon).toBe('unknown');
  });

  it('marks the required fields', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    expect(screen.getByLabelText('Name, required')).toBeOnTheScreen();
    expect(screen.getByLabelText('Final goal, required')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Count'));
    expect(screen.getByLabelText('Unit (many), required')).toBeOnTheScreen();
    expect(screen.getByLabelText('Unit (one), required')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Why, required')).toBeNull();
  });

  it('groups the form under About, Goal, Identity and Reminder', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    for (const title of ['About', 'Goal', 'Identity', 'Reminder']) {
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    }
    expect(screen.getByLabelText('Name').props.placeholder).toBe('e.g. Reading, Drinking');
    expect(screen.getByLabelText('Why').props.placeholder).toBe('e.g. To sleep better');
  });

  it('stores the identity as a full sentence', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    expect(screen.getByText('I am someone who')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.press(screen.getByRole('radio', { name: 'Book' }));
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    await fireEvent.changeText(screen.getByLabelText(IDENTITY), ' reads every day ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const [bundle] = Object.values(store.getState().bundles);
    expect(bundle.habit.identity).toBe('I am someone who reads every day');
  });

  it('does not double a typed or pasted prefix', async () => {
    const store = storeWithIdentity('I am someone who runs');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    await fireEvent.changeText(screen.getByLabelText(IDENTITY), 'I am someone who reads');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(store.getState().bundles.read.habit.identity).toBe('I am someone who reads');
  });

  it('edits only the rest of an identity that starts with the prefix', async () => {
    const store = storeWithIdentity('i am someone who runs');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    const input = screen.getByLabelText(IDENTITY);
    expect(input.props.value).toBe('runs');
    await fireEvent.changeText(input, 'runs at dawn');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(store.getState().bundles.read.habit.identity).toBe('I am someone who runs at dawn');
  });

  it('keeps an older identity word for word unless it is edited', async () => {
    const store = storeWithIdentity('I am a reader');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    expect(screen.getByLabelText(IDENTITY).props.value).toBe('I am a reader');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(store.getState().bundles.read.habit.identity).toBe('I am a reader');
  });

  it('clears the identity when the typed part is emptied', async () => {
    const store = storeWithIdentity('I am someone who runs');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    await fireEvent.changeText(screen.getByLabelText(IDENTITY), '  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(store.getState().bundles.read.habit.identity).toBeNull();
  });

  it('lists the reminder choice as No then Yes', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    const radios = screen
      .getAllByRole('radio')
      .filter((r) => ['No', 'Yes'].includes(r.props.accessibilityLabel));
    expect(radios.map((r) => r.props.accessibilityLabel)).toEqual(['No', 'Yes']);
  });

  it('shows the start value on the slider handle', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    expect(screen.getByText('20% · 6 min')).toBeOnTheScreen();
    expect(screen.getByText('20% · 6 min').props.numberOfLines).toBe(1);
    expect(screen.getByLabelText('Start at').props.accessibilityValue).toEqual({
      text: '20% → 6 min/day',
    });
  });

  it('hides the slider bubble until it is measured, then places it out of flow', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    const flat = (id: string) =>
      Object.assign({}, ...[screen.getByTestId(id).props.style].flat(Infinity).filter(Boolean));
    expect(flat('start-bubble').opacity).toBe(0);
    const layout = (w: number, h: number) => ({
      nativeEvent: { layout: { x: 0, y: 0, width: w, height: h } },
    });
    await fireEvent(screen.getByTestId('start-bubble').parent!, 'layout', layout(300, 100));
    await fireEvent(screen.getByTestId('start-bubble-box'), 'layout', layout(60, 24));
    expect(flat('start-bubble').opacity).toBe(1);
    const box = flat('start-bubble-box');
    expect(box.position).toBe('absolute');
    // Default 20%: the thumb centre is at 14 + (10 / 90) * 272 ≈ 44, the 60dp bubble centred on it.
    expect(box.left).toBeCloseTo(14 + (10 / 90) * 272 - 30);
  });

  it('names the counted unit in the slider bubble', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(screen.getByLabelText('Unit (many)'), 'pages');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    expect(screen.getByText('20% · 6 pages')).toBeOnTheScreen();
  });

  describe('archive asks first', () => {
    const dialog = () => within(screen.getByTestId('confirm-modal'));

    it('asks, and Cancel keeps the habit active', async () => {
      const store = seededStore();
      await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
      await fireEvent.press(screen.getByRole('button', { name: 'Archive' }));
      expect(store.getState().bundles.read.habit.status).toBe('active');
      expect(dialog().getByText('Archive this habit?')).toBeOnTheScreen();
      expect(
        dialog().getByText(
          'It leaves Today and keeps its history. You can restore it from Completed, under Archived.',
        ),
      ).toBeOnTheScreen();
      await fireEvent.press(dialog().getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByText('Archive this habit?')).toBeNull();
      expect(store.getState().bundles.read.habit.status).toBe('active');
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it('archives and leaves on confirm, in the calm button colour', async () => {
      const store = seededStore();
      await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
      await fireEvent.press(screen.getByRole('button', { name: 'Archive' }));
      const confirm = dialog().getByRole('button', { name: 'Archive' });
      expect(StyleSheet.flatten(confirm.props.style).backgroundColor).not.toBe(
        palettes.light.danger,
      );
      await fireEvent.press(confirm);
      expect(store.getState().bundles.read.habit.status).toBe('archived');
      expect(mockReplace).toHaveBeenCalledWith('/');
    });

    it('says so kindly when archiving fails, and Archive works again', async () => {
      const store = seededStore();
      const real = store.getState().archive;
      let failures = 1;
      store.setState({
        archive: (id: string) => {
          if (failures-- > 0) throw new Error('disk full');
          real(id);
        },
      });
      await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
      await fireEvent.press(screen.getByRole('button', { name: 'Archive' }));
      await fireEvent.press(dialog().getByRole('button', { name: 'Archive' }));
      expect(screen.getByText("Couldn't archive just now. Please try again.")).toBeOnTheScreen();
      expect(mockReplace).not.toHaveBeenCalled();
      expect(store.getState().bundles.read.habit.status).toBe('active');
      await fireEvent.press(screen.getByRole('button', { name: 'Archive' }));
      await fireEvent.press(dialog().getByRole('button', { name: 'Archive' }));
      expect(store.getState().bundles.read.habit.status).toBe('archived');
      expect(mockReplace).toHaveBeenCalledWith('/');
    });

    it('archives once on a double press of the confirm', async () => {
      const store = seededStore();
      await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
      await fireEvent.press(screen.getByRole('button', { name: 'Archive' }));
      const confirm = dialog().getByRole('button', { name: 'Archive' });
      const changes = jest.fn();
      store.subscribe(changes);
      // Two taps in the same frame, before the dialog has closed: the host's click handler is
      // what both taps reach.
      await act(async () => {
        confirm.props.onClick({});
        confirm.props.onClick({});
      });
      expect(changes).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledTimes(1);
    });
  });

  describe('restart', () => {
    /** Read, completed on Nov 24; today is the 26th. */
    function completedStore(): StoreApi<AppState> {
      const repo = createFakeRepository();
      repo.createHabit(
        makeHabit({ id: 'read', name: 'Read', createdOn: '2026-11-20', status: 'completed' }),
        makeRevision({ habitId: 'read' }),
        null,
      );
      repo.addLog(makeLog('2026-11-21', 10, 'read'));
      repo.addDecision({ ...makeDecision('completed', '2026-11-24'), habitId: 'read' });
      const store = createAppStore(repo, clock);
      store.getState().init();
      return store;
    }
    const openRestart = (store: StoreApi<AppState>) =>
      renderWithProviders(<HabitFormScreen mode="restart" fromHabitId="read" />, { store });
    const pressSave = () => fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    it('restart locks the name and the kind, measure and period', async () => {
      await openRestart(completedStore());
      expect(
        screen.getByLabelText('Name: Read. You can rename it later in Edit.'),
      ).toBeOnTheScreen();
      expect(screen.getByText('You can rename it later in Edit.')).toBeOnTheScreen();
      expect(screen.getByText('Read')).toBeOnTheScreen();
      // No input: nothing on the screen can change the name.
      expect(screen.queryByPlaceholderText('e.g. Reading, Drinking')).toBeNull();
      expect(screen.queryByDisplayValue('Read')).toBeNull();
      // Kind, measure and period keep theirs.
      expect(screen.getAllByText('To change this, create a new habit.')).toHaveLength(3);
      expect(
        screen.getByLabelText('Kind: Build up. To change this, create a new habit.'),
      ).toBeOnTheScreen();
      expect(screen.queryByLabelText('Build up')).toBeNull();
      expect(screen.queryByLabelText('Minutes')).toBeNull();
      expect(screen.queryByLabelText('Day')).toBeNull();
    });

    it('title reads Restart habit', async () => {
      await openRestart(completedStore());
      expect(screen.getByText('Restart habit')).toBeOnTheScreen();
      expect(screen.queryByText('New habit')).toBeNull();
    });

    it('offers no archive or delete', async () => {
      await openRestart(completedStore());
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    });

    it('saving a restart goes to Today with the habit back', async () => {
      const store = completedStore();
      await openRestart(store);
      await fireEvent.changeText(screen.getByLabelText('Final goal'), '50');
      await fireEvent.changeText(screen.getByLabelText('Why'), 'Calm');
      await pressSave();
      expect(mockReplace).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/');
      expect(mockBack).not.toHaveBeenCalled();
      expect(Object.keys(store.getState().bundles)).toEqual(['read']);
      expect(selectHomeSections(store.getState()).day).toEqual(['read']);
      const bundle = store.getState().bundles.read;
      expect(bundle.habit).toMatchObject({ name: 'Read', status: 'active', why: 'Calm' });
      expect(bundle.logs).toHaveLength(1);
      expect(bundle.revisions.at(-1)).toMatchObject({ effectiveFrom: '2026-11-26', finalGoal: 50 });
    });

    it('cancel goes back and changes nothing', async () => {
      const store = completedStore();
      await openRestart(store);
      const before = store.getState().bundles.read;
      await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(store.getState().bundles.read).toBe(before);
    });

    it('a double Save restarts once', async () => {
      const store = completedStore();
      await openRestart(store);
      const save = screen.getByRole('button', { name: 'Save' });
      await fireEvent.press(save);
      await fireEvent.press(save);
      const { decisions, revisions } = store.getState().bundles.read;
      expect(decisions.filter((d) => d.type === 'restored')).toHaveLength(1);
      expect(revisions).toHaveLength(2);
      expect(mockReplace).toHaveBeenCalledTimes(1);
    });

    it('an invalid goal is asked for before anything is saved', async () => {
      const store = completedStore();
      await openRestart(store);
      await fireEvent.changeText(screen.getByLabelText('Final goal'), '');
      await pressSave();
      expect(store.getState().bundles.read.habit.status).toBe('completed');
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it.each([
      ['deleted', (s: AppState) => s.deleteHabit('read')],
      ['restarted', (s: AppState) => s.restartHabit('read', s.restartDraft('read'))],
    ])('shows the kind message when the habit was %s meanwhile', async (_, meanwhile) => {
      const store = completedStore();
      await openRestart(store);
      await act(async () => meanwhile(store.getState()));
      const before = store.getState().bundles;
      await pressSave();
      expect(screen.getByText("Couldn't save just now. Please try again.")).toBeOnTheScreen();
      expect(store.getState().bundles).toBe(before);
      expect(mockReplace).not.toHaveBeenCalled();
      expect(mockBack).not.toHaveBeenCalled();
    });

    it('opens from the restartFrom route param', async () => {
      mockParams = { restartFrom: 'read' };
      await renderWithProviders(<CreateHabitScreen />, { store: completedStore() });
      expect(screen.getByText('Restart habit')).toBeOnTheScreen();
      expect(screen.getByLabelText('Final goal').props.value).toBe('30');
    });
  });

  it('saves only once when Save is pressed twice', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    const save = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(save);
    await fireEvent.press(save);
    expect(Object.keys(store.getState().bundles)).toHaveLength(1);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('shows a kind message and lets Save retry when saving fails', async () => {
    const store = emptyStore();
    const failing = jest.fn(() => {
      throw new Error('disk full');
    });
    store.setState({ createHabit: failing });
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
    const save = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(save);
    expect(screen.getByText("Couldn't save just now. Please try again.")).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    await fireEvent.press(save);
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it('continues the preview from the current level after a level up', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'read', name: 'Read', createdOn: '2026-11-20' }),
      makeRevision({
        habitId: 'read',
        effectiveFrom: '2026-11-20',
        finalGoal: 60,
        startTarget: 30,
      }),
      null,
    );
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    expect(screen.getByText('30 → 42 → 54 → 60 min/day')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Start at')).toBeNull();
    expect(screen.getByText('Continues from your current level.')).toBeOnTheScreen();
  });

  it('continues from the current level after Level up on a finished habit', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'read', name: 'Read', createdOn: '2026-08-01' }),
      makeRevision({ habitId: 'read', effectiveFrom: '2026-08-01', finalGoal: 30 }),
      null,
    );
    // Every day logged at the final goal, so the habit has finished by today.
    for (let d = new Date(2026, 7, 1); d < new Date(2026, 10, 26); d.setDate(d.getDate() + 1)) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      repo.addLog(makeLog(iso, 30, 'read'));
    }
    const store = createAppStore(repo, clock);
    store.getState().init();
    store.getState().chooseLevelUp('read', 60);
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    expect(screen.queryByLabelText('Start at')).toBeNull();
    expect(screen.getByText('Continues from your current level.')).toBeOnTheScreen();
  });

  it('continues from the current level after a level up on its own', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'read', name: 'Read', createdOn: '2026-11-11' }),
      makeRevision({ habitId: 'read', effectiveFrom: '2026-11-11', finalGoal: 30 }),
      null,
    );
    for (let day = 11; day <= 25; day++) repo.addLog(makeLog(`2026-11-${day}`, 30, 'read'));
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    expect(screen.queryByLabelText('Start at')).toBeNull();
    expect(screen.getByText('Continues from your current level.')).toBeOnTheScreen();
    expect(screen.getByText('12 → 18 → 24 → 30 min/day')).toBeOnTheScreen();
  });

  it('shows a friendly message for a missing habit', async () => {
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="nope" />, {
      store: emptyStore(),
    });
    expect(screen.getByText('This habit could not be found.')).toBeOnTheScreen();
  });

  it('prefills money in whole units and saves it unchanged in cents', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'save', name: 'Save', kind: 'fixed', measure: 'money', period: 'month' }),
      makeRevision({
        habitId: 'save',
        finalGoal: null,
        startPercent: null,
        target: 2000,
        endless: true,
      }),
      null,
    );
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="save" />, { store });
    expect(screen.getByLabelText('Target').props.value).toBe('20');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const revisions = store.getState().bundles.save.revisions;
    expect(revisions[revisions.length - 1].target).toBe(2000);
  });

  it('defaults the limit to zero for cut down and resets an invalid measure', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Fixed'));
    await fireEvent.press(screen.getByLabelText('Yes/No'));
    await fireEvent.press(screen.getByLabelText('Cut down'));
    expect(screen.getByLabelText('Limit').props.value).toBe('0');
    expect(screen.queryByLabelText('Yes/No')).toBeNull();
    expect(screen.getByLabelText('Count').props.accessibilityState.checked).toBe(true);
  });

  it('suggests icons for the name and marks the chosen one', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Drink water');
    const droplet = screen.getByRole('radio', { name: 'Water drop' });
    expect(droplet.props.accessibilityState.checked).toBe(false);
    await fireEvent.press(droplet);
    expect(screen.getByRole('radio', { name: 'Water drop' }).props.accessibilityState.checked).toBe(
      true,
    );
  });

  it('keeps the habit icon in view when editing even if it is not suggested', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'read', name: 'Read', icon: 'dog' }),
      makeRevision({ habitId: 'read' }),
      null,
    );
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    expect(screen.getByRole('radio', { name: 'Dog' }).props.accessibilityState.checked).toBe(true);
  });

  it('asks what a count habit counts and saves it', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    expect(screen.queryByLabelText('Unit (many)')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '20');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    // Both forms of the unit are missing.
    expect(screen.getByText('Say what you are counting, like pages.')).toBeOnTheScreen();
    expect(screen.getByText('Say what one of them is, like page.')).toBeOnTheScreen();
    expect(Object.keys(store.getState().bundles)).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Unit (many)'), ' pages ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const [bundle] = Object.values(store.getState().bundles);
    expect(bundle.habit).toMatchObject({ measure: 'count', unit: 'pages', unitOne: 'page' });
  });

  it('asks a migrated habit for its unit before saving an edit', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'read', name: 'Read', measure: 'count', icon: 'unknown', unit: null }),
      makeRevision({ habitId: 'read', finalGoal: 20 }),
      null,
    );
    const store = createAppStore(repo, clock);
    store.getState().init();
    const update = jest.spyOn(store.getState(), 'updateHabit');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="read" />, { store });
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    // Both forms of the unit are missing.
    expect(screen.getByText('Say what you are counting, like pages.')).toBeOnTheScreen();
    expect(screen.getByText('Say what one of them is, like page.')).toBeOnTheScreen();
    expect(update).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Unit (many)'), 'pages');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(update).toHaveBeenCalledWith(
      'read',
      expect.objectContaining({ icon: 'unknown', unit: 'pages', unitOne: 'page' }),
    );
    expect(store.getState().bundles.read.habit).toMatchObject({ icon: 'unknown', unit: 'pages' });
    expect(mockBack).toHaveBeenCalled();
  });

  it('preview shows the unit as it is typed', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByRole('radio', { name: 'Count' }));
    await fireEvent.changeText(screen.getByLabelText('Final goal, required'), '30');
    await fireEvent.changeText(screen.getByLabelText('Unit (many), required'), 'pages');
    expect(screen.getByText('6 → 12 → 18 → 24 → 30 pages/day')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Unit (many), required'), 'reps');
    expect(screen.getByText('6 → 12 → 18 → 24 → 30 reps/day')).toBeOnTheScreen();
  });

  const many = () => screen.getByLabelText('Unit (many)');
  const one = () => screen.getByLabelText('Unit (one)');

  function countStore(unit: string, unitOne: string | null): StoreApi<AppState> {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'wine', name: 'Wine', icon: 'wine', measure: 'count', unit, unitOne }),
      makeRevision({ habitId: 'wine', finalGoal: 20 }),
      null,
    );
    const store = createAppStore(repo, clock);
    store.getState().init();
    return store;
  }

  it.each([
    ['Minutes', 'e.g. 30', 'e.g. 120', 'e.g. 20', 'e.g. 1000'],
    ['Count', 'e.g. 20', 'e.g. 10', 'e.g. 3', 'e.g. 100'],
    ['Money', 'e.g. 50', 'e.g. 60', 'e.g. 50', 'e.g. 1000'],
  ])('shows an example for each amount (%s)', async (measure, goal, current, target, total) => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText(measure));
    expect(screen.getByPlaceholderText(goal)).toBe(screen.getByLabelText('Final goal'));
    await fireEvent.press(screen.getByLabelText('Cut down'));
    expect(screen.getByPlaceholderText(current)).toBe(screen.getByLabelText('Current amount'));
    expect(screen.getByLabelText('Limit').props.placeholder).toBeUndefined();
    await fireEvent.press(screen.getByLabelText('Fixed'));
    expect(screen.getByPlaceholderText(target)).toBe(screen.getByLabelText('Target'));
    await fireEvent.press(screen.getByLabelText('Until'));
    expect(screen.getByPlaceholderText(total)).toBe(screen.getByLabelText('Final total'));
  });

  it('shows the final goal example after a level up too', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ id: 'run', name: 'Run', icon: 'unknown' }),
      makeRevision({ habitId: 'run', finalGoal: 30, startTarget: 10 }),
      null,
    );
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="run" />, { store });
    expect(screen.getByLabelText('Final goal').props.placeholder).toBe('e.g. 30');
  });

  it.each(['light', 'dark'] as const)(
    'the start bubble uses the palette green (%s)',
    async (scheme) => {
      await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore(), scheme });
      await fireEvent.changeText(screen.getByLabelText('Final goal'), '30');
      const flat = (node: { props: { style?: unknown } }) =>
        Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean));
      expect(flat(screen.getByTestId('start-bubble-box')).backgroundColor).toBe(
        palettes[scheme].primary,
      );
      expect(flat(screen.getByText('20% · 6 min')).color).toBe(palettes[scheme].onPrimary);
      const arrow = screen.getByTestId('start-bubble').children[1] as unknown as {
        props: { style?: unknown };
      };
      expect(flat(arrow).borderTopColor).toBe(palettes[scheme].primary);
    },
  );

  it('a habit with a blank singular opens filled from the rule and follows the plural', async () => {
    const store = countStore('pages', '');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="wine" />, { store });
    expect(one().props.value).toBe('page');
    await fireEvent.changeText(many(), 'cups');
    expect(one().props.value).toBe('cup');
  });

  it('typing the plural fills the singular', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(many(), 'pages');
    expect(one().props.value).toBe('page');
    await fireEvent.changeText(many(), 'reps');
    expect(one().props.value).toBe('rep');
  });

  it('asks for the plural first, with a placeholder for each form', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Count'));
    expect(
      screen.getAllByLabelText(/^Unit \((many|one)\)$/).map((input) => input.props.placeholder),
    ).toEqual(['e.g. pages', 'e.g. page']);
  });

  it('a hand-edited singular is kept when the plural changes', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(many(), 'glasses');
    await fireEvent.changeText(one(), 'glass');
    await fireEvent.changeText(many(), 'glassess');
    expect(one().props.value).toBe('glass');
  });

  it('a singular cleared by hand stays empty and is asked for on save', async () => {
    const store = countStore('pages', 'page');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="wine" />, { store });
    await fireEvent.changeText(one(), '');
    await fireEvent.changeText(many(), 'sheets');
    expect(one().props.value).toBe('');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Say what one of them is, like page.')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('a blank singular does not block saving another measure', async () => {
    const store = emptyStore();
    await renderWithProviders(<HabitFormScreen mode="create" />, { store });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Read');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '20');
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(many(), 'pages');
    await fireEvent.changeText(one(), '');
    await fireEvent.press(screen.getByLabelText('Minutes'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    const [bundle] = Object.values(store.getState().bundles);
    expect(bundle.habit).toMatchObject({ measure: 'minutes', unit: null, unitOne: null });
  });

  it('editing keeps a stored singular that differs from the rule', async () => {
    const store = countStore('glasses', 'glass');
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="wine" />, { store });
    expect(one().props.value).toBe('glass');
    await fireEvent.changeText(many(), 'big glasses');
    expect(one().props.value).toBe('glass');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(store.getState().bundles.wine.habit).toMatchObject({
      unit: 'big glasses',
      unitOne: 'glass',
    });
  });

  it.each([
    ['missing', null],
    ['the same as the rule', 'cup'],
  ])('editing follows the plural when the stored singular is %s', async (_, unitOne) => {
    const store = countStore('cups', unitOne);
    await renderWithProviders(<HabitFormScreen mode="edit" habitId="wine" />, { store });
    expect(one().props.value).toBe('cup');
    await fireEvent.changeText(many(), 'mugs');
    expect(one().props.value).toBe('mug');
  });

  it('a restart keeps a stored singular that differs from the rule', async () => {
    const store = countStore('glasses', 'glass');
    await renderWithProviders(<HabitFormScreen mode="restart" fromHabitId="wine" />, { store });
    await fireEvent.changeText(many(), 'tumblers');
    expect(one().props.value).toBe('glass');
  });

  it('a shared draft keeps a singular that differs from the rule', async () => {
    const draft = { ...emptyDraft, measure: 'count' as const, unit: 'glasses', unitOne: 'glass' };
    await renderWithProviders(<HabitFormScreen mode="shared" draft={draft} />, {
      store: emptyStore(),
    });
    await fireEvent.changeText(many(), 'tumblers');
    expect(one().props.value).toBe('glass');
  });

  it('the preview and the slider use the singular for one', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(many(), 'glasses');
    await fireEvent.changeText(one(), 'glass');
    await fireEvent.changeText(screen.getByLabelText('Final goal'), '1');
    expect(screen.getByText('1 glass/day')).toBeOnTheScreen();
    expect(screen.getByText('20% · 1 glass')).toBeOnTheScreen();
    expect(screen.getByLabelText('Start at').props.accessibilityValue.text).toBe(
      '20% → 1 glass/day',
    );
  });

  it('the preview of an endless habit uses the singular for one', async () => {
    await renderWithProviders(<HabitFormScreen mode="create" />, { store: emptyStore() });
    await fireEvent.press(screen.getByLabelText('Fixed'));
    await fireEvent.press(screen.getByLabelText('Count'));
    await fireEvent.changeText(many(), 'glasses');
    await fireEvent.changeText(one(), 'glass');
    await fireEvent.changeText(screen.getByLabelText('Target'), '1');
    expect(screen.getByText('1 glass/day')).toBeOnTheScreen();
  });
});
