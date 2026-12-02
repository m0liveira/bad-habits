import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { SectionList, StyleSheet } from 'react-native';
import type { StoreApi } from 'zustand';
import { radius, space } from '@/theme/tokens';
import type { Habit, LogEntry, Revision } from '@/domain/types';
import type { Clock } from '@/lib/clock';
import { createAppStore, type AppState } from '@/state/store';
import { dailyLogs, makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { HomeScreen } from '../HomeScreen';

const mockCardMounts: string[] = [];
jest.mock('../HabitCard', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const actual = jest.requireActual<typeof import('../HabitCard')>('../HabitCard');
  const Counted = (p: { habitId: string; host: unknown }) => {
    React.useEffect(() => {
      mockCardMounts.push(p.habitId);
    }, [p.habitId]);
    return React.createElement(actual.HabitCard, p as never);
  };
  return { HabitCard: Counted };
});

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useIsFocused: () => true,
}));

type Point = { x: number; y: number };
/** Every pan built so far, with the callbacks and settings it was given. */
type MockPan = {
  onStart?: (e: Point) => void;
  onEnd?: (e: Point, ok: boolean) => void;
  enabled?: boolean;
  activateAfterLongPress?: number;
};
const mockPans: MockPan[] = [];
jest.mock('react-native-gesture-handler', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const newPan = (): object => {
    const pan: Record<string, unknown> = {};
    mockPans.push(pan);
    const chain: object = new Proxy(
      {},
      {
        get: (_t, key: string) => (value?: unknown) => {
          pan[key] = value;
          return chain;
        },
      },
    );
    return chain;
  };
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    Gesture: { Pan: newPan },
  };
});

let now = new Date(2026, 10, 26, 9, 0, 0);

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) }; // Thursday

/** Read (daily, met), Gym (weekly), Save (weekly fixed money) and Drinks (daily cut-down). */
function seededStore(opts: { finalTotal?: number } = {}): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', name: 'Read', createdOn: '2026-11-26' }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  repo.addLog(makeLog('2026-11-26', 6, 'read'));
  repo.createHabit(
    makeHabit({
      id: 'gym',
      name: 'Gym',
      icon: 'dumbbell',
      measure: 'count',
      period: 'week',
      createdOn: '2026-11-23',
      sortOrder: 1,
    }),
    makeRevision({ id: 'rev-gym', habitId: 'gym', finalGoal: 3, startPercent: 100 }),
    null,
  );
  repo.addLog(makeLog('2026-11-24', 1, 'gym'));
  repo.createHabit(
    makeHabit({
      id: 'save',
      name: 'Save',
      icon: 'piggy-bank',
      kind: 'fixed',
      measure: 'money',
      period: 'week',
      createdOn: '2026-11-01',
      sortOrder: 2,
    }),
    makeRevision({
      id: 'rev-save',
      habitId: 'save',
      finalGoal: null,
      startPercent: null,
      target: 20000,
      endless: opts.finalTotal === undefined,
      finalTotal: opts.finalTotal ?? null,
    }),
    null,
  );
  repo.addLog(makeLog('2026-11-24', 5000, 'save'));
  repo.createHabit(
    makeHabit({
      id: 'drinks',
      name: 'Drinks',
      icon: 'wine',
      kind: 'cut_down',
      measure: 'count',
      unit: 'drinks',
      createdOn: '2026-11-26',
      sortOrder: 3,
    }),
    makeRevision({
      id: 'rev-drinks',
      habitId: 'drinks',
      finalGoal: null,
      startPercent: null,
      baseline: 5,
      limit: 0,
    }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

function singleHabitStore(
  habit: Partial<Habit>,
  revision: Partial<Revision>,
  opts: { logs?: LogEntry[]; clock?: Clock } = {},
): StoreApi<AppState> {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ createdOn: '2026-11-26', ...habit }),
    makeRevision({ habitId: habit.id, ...revision }),
    null,
  );
  for (const l of opts.logs ?? []) repo.addLog(l);
  const store = createAppStore(repo, opts.clock ?? clock);
  store.getState().init();
  return store;
}

const cardIds = () => screen.getAllByTestId(/^habit-card-/).map((n) => n.props.testID);

beforeEach(() => mockPush.mockClear());

function checkFlossStore(): StoreApi<AppState> {
  return singleHabitStore(
    { id: 'floss', name: 'Floss', kind: 'fixed', measure: 'check' },
    { finalGoal: null, startPercent: null, target: 1, endless: true },
  );
}

describe('HomeScreen', () => {
  it("the New habit button uses the quick-log button's shape", async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    const style = StyleSheet.flatten(screen.getByLabelText('Add a habit').props.style);
    expect(style.borderRadius).toBe(radius.md);
  });

  it('shows the header, the date and the tabs with their met counts', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    expect(screen.getByText('My habits')).toBeTruthy();
    expect(screen.getByText('Thursday, Nov 26')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Daily, 1/1' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Weekly, 0/2' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Monthly' })).toBeTruthy();
    expect(screen.queryByText('Today')).toBeNull();
  });

  it('opens on Daily with kind headings and switches tabs', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    expect(screen.getByRole('tab', { name: /^Daily/ }).props.accessibilityState.selected).toBe(
      true,
    );
    expect(screen.getByText('Build up')).toBeTruthy();
    expect(screen.getByText('1 / 1 done')).toBeTruthy();
    expect(screen.getByText('Cut down')).toBeTruthy();
    expect(screen.getByText('Read')).toBeTruthy();
    expect(screen.getByText('Drinks')).toBeTruthy();
    expect(screen.queryByText('Gym')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
    expect(screen.getByText('Gym')).toBeTruthy();
    expect(screen.getByText('Fixed')).toBeTruthy();
    expect(screen.getAllByText('0 / 1 done')).toHaveLength(2);
    expect(screen.queryByText('Read')).toBeNull();
    expect(screen.getByTestId('habit-icon-dumbbell', { hidden: true })).toBeTruthy();
  });

  it('shows no done count on the cut-down heading', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    // Only the build-up heading of the Daily tab carries a count.
    expect(screen.getAllByText(/ done$/)).toHaveLength(1);
  });

  it('shows an empty tab with its illustration', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    await fireEvent.press(screen.getByRole('tab', { name: /^Monthly/ }));
    expect(screen.getByText('No monthly habits yet')).toBeTruthy();
    expect(screen.getByText('Add one when you are ready. Small is fine.')).toBeTruthy();
    expect(screen.queryByTestId(/^habit-card-/)).toBeNull();
    // The header button and the empty tab's own button.
    const adds = screen.getAllByRole('button', { name: 'Add a habit' });
    expect(adds).toHaveLength(2);
    await fireEvent.press(adds[1]);
    expect(mockPush).toHaveBeenCalledWith('/habit/new');
  });

  it('moves a habit below once it is met, and fades it', async () => {
    const repo = createFakeRepository();
    for (const [id, name, sortOrder] of [
      ['a', 'Alpha', 0],
      ['b', 'Beta', 1],
    ] as const) {
      repo.createHabit(
        makeHabit({ id, name, measure: 'count', createdOn: '2026-11-26', sortOrder }),
        makeRevision({ id: `rev-${id}`, habitId: id, finalGoal: 10, startPercent: 10 }),
        null,
      );
    }
    const store = createAppStore(repo, clock);
    store.getState().init();
    await renderWithProviders(<HomeScreen />, { store });
    expect(cardIds()).toEqual(['habit-card-a', 'habit-card-b']);
    await fireEvent.press(screen.getByTestId('quick-log-a'));
    expect(cardIds()).toEqual(['habit-card-b', 'habit-card-a']);
    expect(screen.getByTestId('habit-fade-a').props.style).toMatchObject({ opacity: 0.72 });
    expect(screen.getByTestId('habit-fade-b').props.style).toMatchObject({ opacity: 1 });
  });

  it('opens the detail when the card is pressed anywhere', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    await fireEvent.press(screen.getByTestId('habit-card-read'));
    expect(mockPush).toHaveBeenCalledWith('/habit/read');
  });

  it('reads the goal and progress in the card label, apart from the log button', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    expect(
      screen.getByRole('button', { name: 'Read, 20% of 30 min, 6 / 6 min, done today' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Log an amount for Read. 6 min of 6 min today.' }),
    ).toBeTruthy();
  });

  it('keeps the log button outside the card press target, so screen readers reach both', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    const card = screen.getByTestId('habit-card-read');
    // VoiceOver hides the children of an accessible element: the button must not be one of them.
    expect(within(card).queryByTestId('quick-log-read')).toBeNull();
    expect(screen.getByTestId('quick-log-read')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('quick-log-read'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('logs +1 from the card button and updates its text', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
    expect(screen.getByText('1 / 3')).toBeTruthy();
    expect(screen.getByText('2 more this week')).toBeTruthy();
    expect(screen.getByText('33% of 3 / wk')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Log 1 for Gym. 1 of 3 this week.'));
    expect(screen.getByText('2 / 3')).toBeTruthy();
    expect(screen.getByText('1 more this week')).toBeTruthy();
    expect(screen.getByText('67% of 3 / wk')).toBeTruthy();
  });

  it('lets a met daily minutes habit log more through the amount sheet', async () => {
    const store = seededStore();
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByLabelText('Log an amount for Read. 6 min of 6 min today.'));
    await fireEvent.changeText(screen.getByLabelText('Minutes'), '10');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(
      store
        .getState()
        .bundles.read.logs.map((l) => l.value)
        .sort((a, b) => a - b),
    ).toEqual([6, 10]);
  });

  it('opens the amount sheet for money and logs cents', async () => {
    const store = seededStore();
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
    await fireEvent.press(screen.getByLabelText(/^Log an amount for Save/));
    await fireEvent.changeText(screen.getByLabelText('Amount (EUR)'), '12,50');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    const logs = store.getState().bundles.save.logs;
    expect(logs.map((l) => l.value)).toContain(1250);
    expect(screen.getByText('€62.50 / €200')).toBeTruthy();
    expect(screen.getByText('€137.50 more this week')).toBeTruthy();
  });

  it('shows the first-launch empty state with a way to add a habit', async () => {
    await renderWithProviders(<HomeScreen />);
    expect(screen.getByText('No habits yet')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Add your first habit' }));
    expect(mockPush).toHaveBeenCalledWith('/habit/new');
  });

  const flatContent = (page: { props: Record<string, unknown> }) =>
    StyleSheet.flatten(page.props.contentContainerStyle as object) as {
      flexGrow: number;
      paddingBottom: number;
    };

  it('the empty list lets the empty state fill the page on first launch', async () => {
    await renderWithProviders(<HomeScreen />);
    const content = flatContent(screen.getByTestId('empty-page'));
    expect(content.flexGrow).toBe(1);
    expect(content.paddingBottom).toBeGreaterThan(0);
  });

  it('the empty list lets the empty state fill the page on an empty period tab', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    await fireEvent.press(screen.getByRole('tab', { name: /^Monthly/ }));
    expect(flatContent(screen.getByTestId('empty-page')).flexGrow).toBe(1);
  });

  it('opens the add form from the header button', async () => {
    await renderWithProviders(<HomeScreen />, { store: seededStore() });
    await fireEvent.press(screen.getByLabelText('Add a habit'));
    expect(mockPush).toHaveBeenCalledWith('/habit/new');
  });

  it('shows the finish banner and opens the finish screen', async () => {
    const store = seededStore({ finalTotal: 25000 });
    store.getState().logEntry('save', 20000);
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
    expect(screen.getByText("Goal reached. Choose what's next.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId('habit-card-save'));
    expect(mockPush).toHaveBeenCalledWith('/habit/save/finish');
  });

  it('shows a kind note with the why after a cut-down log', async () => {
    const store = singleHabitStore(
      {
        id: 'drinks',
        name: 'Drinks',
        kind: 'cut_down',
        measure: 'count',
        why: 'More energy',
      },
      { finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
    );
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByLabelText(/^Log 1 for Drinks/));
    expect(
      screen.getByText('Logged. A slip is just information, not a failure. More energy'),
    ).toBeTruthy();
    expect(screen.getByText('1 / 4 max')).toBeTruthy();
    expect(screen.getByText('3 left today')).toBeTruthy();
    expect(screen.getByText('20% toward 0')).toBeTruthy();
  });

  it('survives a habit being deleted while Home is mounted', async () => {
    const store = seededStore();
    await renderWithProviders(<HomeScreen />, { store });
    await act(async () => {
      store.getState().deleteHabit('drinks');
    });
    expect(screen.queryByText('Drinks')).toBeNull();
    expect(screen.queryByText('Cut down')).toBeNull();
    expect(screen.getByText('Read')).toBeTruthy();
  });

  it('shows the empty page when all data is deleted while Home is mounted', async () => {
    const store = seededStore();
    await renderWithProviders(<HomeScreen />, { store });
    expect(screen.getByText('Read')).toBeTruthy();
    await act(async () => {
      await store.getState().deleteAllData();
    });
    expect(screen.queryByText('Read')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add your first habit' })).toBeTruthy();
  });

  describe('groups', () => {
    /** Three daily build-up habits (one met), and two cut-down ones. */
    function groupStore(): StoreApi<AppState> {
      const repo = createFakeRepository();
      const add = (id: string, kind: Habit['kind'], sortOrder: number) => {
        repo.createHabit(
          makeHabit({ id, name: id, kind, createdOn: '2026-11-26', sortOrder }),
          kind === 'cut_down'
            ? makeRevision({
                id: `rev-${id}`,
                habitId: id,
                finalGoal: null,
                startPercent: null,
                baseline: 5,
                limit: 0,
              })
            : makeRevision({ id: `rev-${id}`, habitId: id }),
          null,
        );
      };
      add('a', 'build_up', 0);
      add('b', 'build_up', 1);
      add('c', 'build_up', 2);
      add('d', 'cut_down', 3);
      add('e', 'cut_down', 4);
      repo.addLog(makeLog('2026-11-26', 6, 'a'));
      const store = createAppStore(repo, clock);
      store.getState().init();
      return store;
    }
    const heading = (name: string) => screen.getByRole('button', { name });

    it('closing a group hides its cards and keeps its heading', async () => {
      await renderWithProviders(<HomeScreen />, { store: groupStore() });
      expect(heading('Build up, 1 / 3 done').props.accessibilityState.expanded).toBe(true);
      await fireEvent.press(heading('Build up, 1 / 3 done'));
      expect(heading('Build up, 1 / 3 done').props.accessibilityState.expanded).toBe(false);
      expect(screen.queryByTestId('habit-card-a')).toBeNull();
      expect(screen.queryByTestId('habit-card-c')).toBeNull();
      expect(screen.getByTestId('habit-card-d')).toBeTruthy();
      await fireEvent.press(heading('Build up, 1 / 3 done'));
      expect(screen.getByTestId('habit-card-a')).toBeTruthy();
      expect(heading('Build up, 1 / 3 done').props.accessibilityState.expanded).toBe(true);
    });

    it('a closed cut-down group says how many', async () => {
      await renderWithProviders(<HomeScreen />, { store: groupStore() });
      expect(screen.queryByText('2 habits')).toBeNull();
      await fireEvent.press(heading('Cut down'));
      expect(screen.getByText('2 habits')).toBeTruthy();
      expect(heading('Cut down, 2 habits')).toBeTruthy();
      await fireEvent.press(heading('Cut down, 2 habits'));
      expect(screen.queryByText('2 habits')).toBeNull();
    });

    it('a closed cut-down group with one habit says 1 habit', async () => {
      const store = singleHabitStore(
        { id: 'drinks', name: 'Drinks', kind: 'cut_down', measure: 'count' },
        { finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
      );
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(heading('Cut down'));
      expect(screen.getByText('1 habit')).toBeTruthy();
    });

    it('each tab keeps its own', async () => {
      const store = seededStore();
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(heading('Build up, 1 / 1 done'));
      expect(screen.queryByTestId('habit-card-read')).toBeNull();
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      expect(screen.getByTestId('habit-card-gym')).toBeTruthy();
      await fireEvent.press(screen.getByRole('tab', { name: /^Daily/ }));
      expect(screen.queryByTestId('habit-card-read')).toBeNull();
      expect(store.getState().closedGroups).toEqual(['day:build_up']);
    });

    it('all groups closed still shows the headings', async () => {
      await renderWithProviders(<HomeScreen />, { store: groupStore() });
      await fireEvent.press(heading('Build up, 1 / 3 done'));
      await fireEvent.press(heading('Cut down'));
      expect(screen.queryByText('No daily habits yet')).toBeNull();
      expect(screen.queryByTestId(/^habit-card-/)).toBeNull();
      expect(heading('Build up, 1 / 3 done')).toBeTruthy();
      expect(heading('Cut down, 2 habits')).toBeTruthy();
    });

    it('a closed group still counts in the tab', async () => {
      await renderWithProviders(<HomeScreen />, { store: groupStore() });
      expect(screen.getByRole('tab', { name: 'Daily, 1/3' })).toBeTruthy();
      await fireEvent.press(heading('Build up, 1 / 3 done'));
      expect(screen.getByRole('tab', { name: 'Daily, 1/3' })).toBeTruthy();
    });

    it('keeps 2xl between groups, open or closed, and none before the first', async () => {
      await renderWithProviders(<HomeScreen />, { store: groupStore() });
      const gap = (key: string) =>
        StyleSheet.flatten(screen.getByTestId(`group-${key}`).props.style).marginTop;
      expect(gap('day:build_up')).toBe(0);
      expect(gap('day:cut_down')).toBe(space['2xl']);
      await fireEvent.press(heading('Build up, 1 / 3 done'));
      expect(gap('day:build_up')).toBe(0);
      expect(gap('day:cut_down')).toBe(space['2xl']);
      await fireEvent.press(heading('Cut down'));
      expect(gap('day:cut_down')).toBe(space['2xl']);
    });

    it('keys each section by tab and kind, so a tab switch never reuses another group', async () => {
      const seen: (string | undefined)[][] = [];
      const render = SectionList.prototype.render;
      const spy = jest.spyOn(SectionList.prototype, 'render').mockImplementation(function (
        this: InstanceType<typeof SectionList>,
      ) {
        seen.push((this.props.sections as { key?: string }[]).map((s) => s.key));
        return render.call(this);
      });
      try {
        const store = seededStore();
        await renderWithProviders(<HomeScreen />, { store });
        await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
        const day = seen.find((keys) => keys.every((k) => k?.startsWith('day:')));
        const week = seen[seen.length - 1];
        expect(day?.length).toBeGreaterThan(0);
        expect(week.length).toBeGreaterThan(0);
        for (const keys of [day ?? [], week]) {
          expect(new Set(keys).size).toBe(keys.length);
        }
        expect(week.every((k) => k?.startsWith('week:'))).toBe(true);
      } finally {
        spy.mockRestore();
      }
    });

    it('a level-up in a closed group still shows its sheet', async () => {
      const store = singleHabitStore(
        { id: 'h', name: 'Read', createdOn: '2026-11-05' },
        { effectiveFrom: '2026-11-05', finalGoal: 30 },
        {
          logs: dailyLogs('2026-11-05', '2026-11-19', 30, 'h'),
          clock: { now: () => new Date(2026, 10, 20, 9, 0, 0) },
        },
      );
      store.getState().toggleGroup('day:build_up');
      await renderWithProviders(<HomeScreen />, { store });
      expect(screen.queryByTestId('habit-card-h')).toBeNull();
      expect(screen.getByText('Level 2: 12 min a day')).toBeTruthy();
    });
  });

  describe('hold to count', () => {
    const on = { x: 20, y: 20 };
    const countStore = (opts: { habit?: Partial<Habit>; revision?: Partial<Revision> } = {}) =>
      singleHabitStore(
        { id: 'pushups', name: 'Push-ups', measure: 'count', ...opts.habit },
        { finalGoal: 50, startTarget: 10, startPercent: null, ...opts.revision },
        { clock: { now: () => now } },
      );
    /** The pan of the (only) holdable card: the last enabled one with a long-press delay. */
    const cardPan = () => {
      const holdable = (p: MockPan) => p.enabled === true && p.activateAfterLongPress;
      const pan = [...mockPans].reverse().find(holdable);
      if (!pan) throw new Error('no holdable pan');
      return pan;
    };
    const holdTo = async (count: number) => {
      await act(async () => cardPan().onStart?.(on));
      await act(async () => jest.advanceTimersByTime(333 * (count - 1)));
    };
    const release = () => act(async () => cardPan().onEnd?.(on, true));
    const logsOf = (store: StoreApi<AppState>) => store.getState().bundles.pushups?.logs ?? [];

    beforeEach(() => {
      jest.useFakeTimers();
      now = new Date(2026, 10, 26, 9, 0, 0);
      mockPans.length = 0;
    });
    afterEach(() => jest.useRealTimers());

    it('holding a count card logs one entry with the total', async () => {
      const store = countStore();
      await renderWithProviders(<HomeScreen />, { store });
      await holdTo(5);
      await release();
      expect(logsOf(store).map((l) => [l.value, l.date])).toEqual([[5, '2026-11-26']]);
    });

    it('holding a cut-down card logs once and shows its note once', async () => {
      const store = countStore({
        habit: { id: 'pushups', name: 'Drinks', kind: 'cut_down', why: 'More energy' },
        revision: { finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
      });
      await renderWithProviders(<HomeScreen />, { store });
      await holdTo(2);
      await release();
      expect(logsOf(store).map((l) => l.value)).toEqual([2]);
      expect(
        screen.getAllByText('Logged. A slip is just information, not a failure. More energy'),
      ).toHaveLength(1);
    });

    it('a hold that ends after midnight logs on the new day', async () => {
      const store = countStore();
      await renderWithProviders(<HomeScreen />, { store });
      await holdTo(3);
      now = new Date(2026, 10, 27, 0, 5, 0);
      await release();
      expect(logsOf(store).map((l) => [l.value, l.date])).toEqual([[3, '2026-11-27']]);
    });

    it('a hold whose habit was deleted logs nothing', async () => {
      const store = countStore();
      await renderWithProviders(<HomeScreen />, { store });
      await holdTo(3);
      const pan = cardPan();
      const repo = store.getState();
      await act(async () => repo.deleteHabit('pushups'));
      await act(async () => pan.onEnd?.(on, true));
      expect(store.getState().bundles.pushups).toBeUndefined();
      expect(logsOf(store)).toEqual([]);
    });

    // The clock moved back after the habit was made "tomorrow".
    const tomorrow = { habit: { createdOn: '2026-11-27' } };

    it("a log that isn't allowed shows a kind message (tap)", async () => {
      const store = countStore(tomorrow);
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(screen.getByTestId('quick-log-pushups'));
      expect(screen.getByText('That day cannot be logged.')).toBeTruthy();
      expect(logsOf(store)).toEqual([]);
    });

    it("a log that isn't allowed shows a kind message (hold)", async () => {
      const store = countStore(tomorrow);
      await renderWithProviders(<HomeScreen />, { store });
      await holdTo(3);
      await release();
      expect(screen.getByText('That day cannot be logged.')).toBeTruthy();
      expect(logsOf(store)).toEqual([]);
    });

    it("a log that isn't allowed shows a kind message (amount sheet)", async () => {
      const store = countStore(tomorrow);
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent(screen.getByTestId('quick-log-pushups'), 'accessibilityAction', {
        nativeEvent: { actionName: 'addAmount' },
      });
      await fireEvent.changeText(screen.getByLabelText('Count'), '10');
      await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
      expect(screen.getByText('That day cannot be logged.')).toBeTruthy();
      expect(screen.queryByText('Add an amount')).toBeNull();
      expect(logsOf(store)).toEqual([]);
    });

    it('the Add an amount action opens the amount sheet', async () => {
      const store = countStore();
      await renderWithProviders(<HomeScreen />, { store });
      const button = screen.getByTestId('quick-log-pushups');
      expect(button.props.accessibilityActions).toEqual([
        { name: 'addAmount', label: 'Add an amount for Push-ups' },
      ]);
      await fireEvent(button, 'accessibilityAction', { nativeEvent: { actionName: 'addAmount' } });
      expect(screen.getByText('Add an amount')).toBeTruthy();
    });

    it('offers no hold on a minutes card', async () => {
      const store = singleHabitStore({ id: 'read', name: 'Read' }, {});
      await renderWithProviders(<HomeScreen />, { store });
      expect(screen.getByTestId('quick-log-read').props.accessibilityActions).toBeUndefined();
      expect(mockPans.filter((p) => p.enabled === true && p.activateAfterLongPress)).toHaveLength(
        0,
      );
    });
  });

  describe('tap and undo on yes/no habits', () => {
    const checkStore = (o: { habit?: Partial<Habit>; logs?: LogEntry[]; clock?: Clock } = {}) =>
      singleHabitStore(
        { id: 'floss', name: 'Floss', kind: 'fixed', measure: 'check', ...o.habit },
        { finalGoal: null, startPercent: null, target: 1, endless: true },
        o,
      );
    const tap = () => fireEvent.press(screen.getByTestId('quick-log-floss'));
    const logsOf = (store: StoreApi<AppState>) => store.getState().bundles.floss.logs;

    it('a second tap undoes a yes/no habit and Undo restores the same entry', async () => {
      const store = checkStore();
      await renderWithProviders(<HomeScreen />, { store });
      await tap();
      const marked = logsOf(store);
      expect(marked).toHaveLength(1);
      await tap();
      expect(logsOf(store)).toEqual([]);
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      await fireEvent.press(screen.getByText('Undo'));
      // The same entry: id, date and createdAt included.
      expect(logsOf(store)).toEqual(marked);
      expect(screen.queryByTestId('snackbar')).toBeNull();
    });

    it('undoes a weekly yes/no habit logged on an earlier day', async () => {
      const tuesday = makeLog('2026-11-24', 1, 'floss');
      const store = checkStore({
        habit: { period: 'week', createdOn: '2026-11-01' },
        logs: [tuesday],
      });
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      await tap();
      expect(logsOf(store)).toEqual([]);
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      await fireEvent.press(screen.getByText('Undo'));
      expect(logsOf(store)).toEqual([tuesday]);
    });

    it('undoes a weekly mark made before a month end, and only that week', async () => {
      const lastWeek = makeLog('2026-11-29', 1, 'floss'); // Sunday
      const monday = makeLog('2026-11-30', 1, 'floss');
      const store = checkStore({
        habit: { period: 'week', createdOn: '2026-11-01' },
        logs: [lastWeek, monday],
        clock: { now: () => new Date(2026, 11, 2, 9) },
      });
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      await tap();
      expect(logsOf(store)).toEqual([lastWeek]);
    });

    it("never deletes yesterday's log after midnight", async () => {
      let now = new Date(2026, 10, 26, 23, 50);
      const yesterday = makeLog('2026-11-26', 1, 'floss');
      const store = checkStore({ logs: [yesterday], clock: { now: () => now } });
      await renderWithProviders(<HomeScreen />, { store });
      now = new Date(2026, 10, 27, 0, 10);
      await tap();
      expect(logsOf(store).map((l) => l.date)).toEqual(['2026-11-26', '2026-11-27']);
      expect(logsOf(store)[0]).toEqual(yesterday);
      expect(screen.queryByText('Entry deleted')).toBeNull();
    });

    it('the Undo notice goes away once the habit is marked again', async () => {
      const store = checkStore();
      await renderWithProviders(<HomeScreen />, { store });
      await tap();
      await tap();
      expect(screen.getByText('Undo')).toBeTruthy();
      await tap();
      expect(logsOf(store)).toHaveLength(1);
      expect(screen.queryByTestId('snackbar')).toBeNull();
    });

    it('the Undo notice goes away once its habit is deleted', async () => {
      const store = checkStore();
      await renderWithProviders(<HomeScreen />, { store });
      await tap();
      await tap();
      await act(async () => store.getState().deleteHabit('floss'));
      expect(store.getState().bundles).toEqual({});
      expect(screen.queryByTestId('snackbar')).toBeNull();
    });

    it('a notice that left stays away when the new mark is removed elsewhere', async () => {
      const store = checkStore();
      await renderWithProviders(<HomeScreen />, { store });
      await tap();
      await tap();
      await tap();
      const [again] = logsOf(store);
      await act(async () => {
        store.getState().deleteLog('floss', again.id);
      });
      expect(logsOf(store)).toEqual([]);
      expect(screen.queryByTestId('snackbar')).toBeNull();
    });

    it('a plain notice stays when another habit is logged or deleted', async () => {
      const store = seededStore();
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(screen.getByLabelText(/^Log 1 for Drinks/));
      const note = /^Logged\. A slip is just information/;
      expect(screen.getByText(note)).toBeTruthy();
      await act(async () => {
        store.getState().logEntry('read', 5);
      });
      expect(screen.getByText(note)).toBeTruthy();
      await act(async () => store.getState().deleteHabit('drinks'));
      expect(screen.getByText(note)).toBeTruthy();
      expect(screen.queryByText('Undo')).toBeNull();
    });

    it('an undo of another habit replaces the notice and restores only its own entry', async () => {
      const repo = createFakeRepository();
      for (const id of ['floss', 'stretch']) {
        repo.createHabit(
          makeHabit({ id, name: id, kind: 'fixed', measure: 'check', createdOn: '2026-11-26' }),
          makeRevision({
            id: `rev-${id}`,
            habitId: id,
            finalGoal: null,
            startPercent: null,
            target: 1,
            endless: true,
          }),
          null,
        );
      }
      const store = createAppStore(repo, clock);
      store.getState().init();
      await renderWithProviders(<HomeScreen />, { store });
      for (const id of ['floss', 'stretch']) {
        await fireEvent.press(screen.getByTestId(`quick-log-${id}`));
        await fireEvent.press(screen.getByTestId(`quick-log-${id}`));
      }
      expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
      expect(screen.getByText('Entry deleted')).toBeTruthy();
      await fireEvent.press(screen.getByText('Undo'));
      expect(store.getState().bundles.floss.logs).toEqual([]);
      expect(store.getState().bundles.stretch.logs).toHaveLength(1);
    });

    it('a new undo after a notice left keeps its own 5 seconds', async () => {
      jest.useFakeTimers();
      try {
        const store = checkStore();
        await renderWithProviders(<HomeScreen />, { store });
        await tap();
        await tap();
        await act(async () => jest.advanceTimersByTime(3000));
        await tap();
        expect(screen.queryByTestId('snackbar')).toBeNull();
        await tap();
        await act(async () => jest.advanceTimersByTime(4900));
        expect(screen.getByText('Entry deleted')).toBeTruthy();
        await act(async () => jest.advanceTimersByTime(250));
        expect(screen.queryByTestId('snackbar')).toBeNull();
      } finally {
        jest.useRealTimers();
      }
    });
  });

  it('asks for the minutes of a daily minutes habit instead of logging the target', async () => {
    const store = singleHabitStore({ id: 'read', name: 'Read' }, {});
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByTestId('quick-log-read'));
    expect(store.getState().bundles.read.logs).toHaveLength(0);
    expect(screen.getByLabelText('Minutes')).toBeTruthy();
  });

  it('opens the amount sheet for cut-down minutes and does not log the target', async () => {
    const store = singleHabitStore(
      { id: 'scroll', name: 'Scrolling', kind: 'cut_down', measure: 'minutes' },
      { finalGoal: null, startPercent: null, baseline: 60, limit: 0 },
    );
    await renderWithProviders(<HomeScreen />, { store });
    await fireEvent.press(screen.getByTestId('quick-log-scroll'));
    expect(store.getState().bundles.scroll.logs).toHaveLength(0);
    expect(screen.getByLabelText('Minutes')).toBeTruthy();
  });

  it('gives a cut-down-only tab no count and never shows the why on cards', async () => {
    const store = singleHabitStore(
      { id: 'drinks', name: 'Drinks', kind: 'cut_down', measure: 'count', why: 'More energy' },
      { finalGoal: null, startPercent: null, baseline: 5, limit: 0 },
    );
    await renderWithProviders(<HomeScreen />, { store });
    expect(screen.getByRole('tab', { name: 'Daily' })).toBeTruthy();
    expect(screen.queryByText(/done$/)).toBeNull();
    expect(screen.queryByText('More energy')).toBeNull();
  });

  describe('visited tab lists', () => {
    const dayList = () => screen.getByTestId('home-list-day', { hidden: true });
    const weekList = () => screen.getByTestId('home-list-week', { hidden: true });
    const display = (el: { props: { style?: unknown } }) =>
      StyleSheet.flatten(el.props.style as never)?.display;

    it('keeps a visited tab mounted and hides it', async () => {
      await renderWithProviders(<HomeScreen />, { store: seededStore() });
      expect(screen.queryByTestId('home-list-week', { hidden: true })).toBeNull();
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      expect(display(dayList())).toBe('none');
      expect(display(weekList())).not.toBe('none');
      expect(screen.queryByTestId('home-list-month', { hidden: true })).toBeNull();
    });

    it('hides a kept list from screen readers while it is hidden', async () => {
      await renderWithProviders(<HomeScreen />, { store: seededStore() });
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      expect(dayList().props.importantForAccessibility).toBe('no-hide-descendants');
      expect(dayList().props.accessibilityElementsHidden).toBe(true);
      expect(weekList().props.importantForAccessibility).toBe('auto');
      expect(weekList().props.accessibilityElementsHidden).toBe(false);
    });

    it('does not rebuild cards when switching back', async () => {
      await renderWithProviders(<HomeScreen />, { store: seededStore() });
      mockCardMounts.length = 0;
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      await fireEvent.press(screen.getByRole('tab', { name: /^Daily/ }));
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      expect(mockCardMounts.filter((id) => id === 'read')).toHaveLength(0);
      expect(mockCardMounts.filter((id) => id === 'gym')).toHaveLength(1);
    });

    it('does not re-render a kept list on a tab switch', async () => {
      const renders = jest.spyOn(SectionList.prototype, 'render');
      try {
        await renderWithProviders(<HomeScreen />, { store: seededStore() });
        await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
        const before = renders.mock.calls.length;
        await fireEvent.press(screen.getByRole('tab', { name: /^Daily/ }));
        await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
        expect(renders.mock.calls.length).toBe(before);
      } finally {
        renders.mockRestore();
      }
    });

    it('updates a hidden tab', async () => {
      const store = seededStore();
      await renderWithProviders(<HomeScreen />, { store });
      const label = () => screen.getByTestId('quick-log-drinks').props.accessibilityLabel;
      const before = label();
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      await act(async () => {
        store.getState().logEntry('drinks', 1);
      });
      await fireEvent.press(screen.getByRole('tab', { name: /^Daily/ }));
      expect(label()).not.toBe(before);
    });

    it('shows a closed group correctly after a switch back', async () => {
      const store = seededStore();
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      await act(async () => store.getState().toggleGroup('day:build_up'));
      await fireEvent.press(screen.getByRole('tab', { name: /^Daily/ }));
      expect(screen.queryByTestId('habit-card-read')).toBeNull();
      expect(screen.getByTestId('group-day:build_up')).toBeTruthy();
    });

    it('shows one snackbar whatever the tab', async () => {
      const store = checkFlossStore();
      await renderWithProviders(<HomeScreen />, { store });
      await fireEvent.press(screen.getByTestId('quick-log-floss'));
      await fireEvent.press(screen.getByTestId('quick-log-floss'));
      expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
      await fireEvent.press(screen.getByRole('tab', { name: /^Weekly/ }));
      await fireEvent.press(screen.getByRole('tab', { name: /^Daily/ }));
      expect(screen.getAllByTestId('snackbar')).toHaveLength(1);
    });

    it('shows one level-up sheet whatever the tab', async () => {
      const store = singleHabitStore(
        { id: 'h', name: 'Read', createdOn: '2026-11-05' },
        { effectiveFrom: '2026-11-05', finalGoal: 30 },
        {
          logs: dailyLogs('2026-11-05', '2026-11-19', 30, 'h'),
          clock: { now: () => new Date(2026, 10, 20, 9, 0, 0) },
        },
      );
      await renderWithProviders(<HomeScreen />, { store });
      expect(screen.getAllByText('Level 2: 12 min a day')).toHaveLength(1);
    });
  });
});
