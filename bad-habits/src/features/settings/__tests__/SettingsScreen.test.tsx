import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import * as Notifications from 'expo-notifications';
import { palettes } from '@/theme/tokens';
import { emptyBackup } from '@/backup/backupFile';
import { createAppStore, type AppState } from '@/state/store';
import { addDays } from '@/domain/engine/periods';
import { makeHabit, makeLog, makeRevision } from '../../../../test/factories';
import { createFakeRepository } from '../../../../test/fakeRepository';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { SettingsScreen } from '../SettingsScreen';

let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => mockScheme,
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/settings',
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

function storeWithHabit() {
  const repo = createFakeRepository();
  repo.createHabit(
    makeHabit({ id: 'read', createdOn: '2026-11-26', weekStart: 1 }),
    makeRevision({ habitId: 'read' }),
    null,
  );
  const store = createAppStore(repo, clock);
  store.getState().init();
  return store;
}

const HEADINGS = ['Preferences', 'Reminders', 'Year in review', 'Your data', 'About'];
const headings = () =>
  screen
    .getAllByRole('header')
    .map((h) => h.props.children as string)
    .filter((name) => HEADINGS.includes(name));

const granted = { status: 'granted', granted: true } as never;
afterEach(() => {
  // Tests may override the permission answers; put back the granted defaults.
  jest.mocked(Notifications.getPermissionsAsync).mockReset().mockResolvedValue(granted);
  jest.mocked(Notifications.requestPermissionsAsync).mockReset().mockResolvedValue(granted);
});

describe('SettingsScreen', () => {
  it('groups settings in titled cards', async () => {
    await renderWithProviders(<SettingsScreen />, { store: storeWithHabit() });
    expect(headings()).toEqual(['Preferences', 'Reminders', 'Your data', 'About']);
    const preferences = screen.getByTestId('form-group-Preferences');
    expect(within(preferences).getByLabelText('Currency')).toBeTruthy();
    expect(within(preferences).getByLabelText('Theme')).toBeTruthy();
    const reminders = screen.getByTestId('form-group-Reminders');
    expect(within(reminders).getByLabelText('Evening check')).toBeTruthy();
    const data = screen.getByTestId('form-group-Your data');
    expect(within(data).getByRole('button', { name: 'Export backup' })).toBeTruthy();
    expect(screen.queryAllByText('Backup')).toHaveLength(0);
  });

  it('no year card without a review', async () => {
    await renderWithProviders(<SettingsScreen />, { store: storeWithHabit() });
    expect(screen.queryByText('Year in review')).toBeNull();
  });

  it('a year card sits between Reminders and Your data once a year has a review', async () => {
    const repo = createFakeRepository();
    repo.createHabit(
      makeHabit({ createdOn: '2026-01-05' }),
      makeRevision({ effectiveFrom: '2026-01-05' }),
      null,
    );
    for (let i = 0; i < 30; i++) repo.addLog(makeLog(addDays('2026-01-05', i), 30));
    const store = createAppStore(repo, { now: () => new Date(2027, 5, 1, 9, 0, 0) });
    store.getState().init();
    await renderWithProviders(<SettingsScreen />, { store });
    expect(headings()).toEqual([
      'Preferences',
      'Reminders',
      'Year in review',
      'Your data',
      'About',
    ]);
    expect(screen.getAllByText('Year in review')).toHaveLength(1);
  });

  it('choosing Dark writes the setting and recolors text', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
    expect(store.getState().settings.theme).toBe('dark');
    const style = StyleSheet.flatten(screen.getByText('Settings').props.style);
    expect(style.color).toBe(palettes.dark.ink);
  });

  it('choosing Light on a phone in dark mode recolors text to light', async () => {
    mockScheme = 'dark';
    try {
      const store = storeWithHabit();
      await renderWithProviders(<SettingsScreen />, { store });
      expect(StyleSheet.flatten(screen.getByText('Settings').props.style).color).toBe(
        palettes.dark.ink,
      );
      await fireEvent.press(screen.getByRole('radio', { name: 'Light' }));
      expect(store.getState().settings.theme).toBe('light');
      const style = StyleSheet.flatten(screen.getByText('Settings').props.style);
      expect(style.color).toBe(palettes.light.ink);
    } finally {
      mockScheme = 'light';
    }
  });

  it('choosing Sunday changes the setting but not existing habits', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    await fireEvent.press(screen.getByRole('radio', { name: 'Sunday' }));
    expect(store.getState().settings.weekStart).toBe(0);
    expect(store.getState().bundles.read!.habit.weekStart).toBe(1);
    expect(screen.getByText('Applies to new habits.')).toBeTruthy();
  });

  it('choosing a currency writes it', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    await fireEvent.press(screen.getByRole('radio', { name: '$ USD' }));
    expect(store.getState().settings.currency).toBe('USD');
  });

  it('turning the evening check on asks for permission and explains a denial', async () => {
    const store = storeWithHabit();
    store.getState().setSetting('eveningCheck', { enabled: false, time: '21:30' });
    const denied = { status: 'denied', granted: false, canAskAgain: false } as never;
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(denied);
    await renderWithProviders(<SettingsScreen />, { store });
    await fireEvent(screen.getByLabelText('Evening check'), 'valueChange', true);
    expect(store.getState().settings.eveningCheck.enabled).toBe(true);
    expect(await screen.findByText(/Notifications are off for Bad Habits/)).toBeTruthy();
  });

  it('toggling the evening check off hides the time field', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    expect(screen.getByLabelText('Evening check time')).toBeTruthy();
    await fireEvent(screen.getByLabelText('Evening check'), 'valueChange', false);
    expect(store.getState().settings.eveningCheck.enabled).toBe(false);
    expect(screen.queryByLabelText('Evening check time')).toBeNull();
  });

  it('saves a valid time on blur and rejects an invalid one kindly', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    const field = screen.getByLabelText('Evening check time');
    await fireEvent.changeText(field, '20:15');
    await fireEvent(field, 'blur');
    expect(store.getState().settings.eveningCheck.time).toBe('20:15');
    await fireEvent.changeText(field, '99:99');
    await fireEvent(field, 'blur');
    expect(store.getState().settings.eveningCheck.time).toBe('20:15');
    expect(screen.getByText('Pick a time like 21:00.')).toBeTruthy();
  });

  it('the time shown is the default after all data is deleted, and a blur keeps it', async () => {
    const store = storeWithHabit();
    store.getState().setSetting('eveningCheck', { enabled: true, time: '20:15' });
    await renderWithProviders(<SettingsScreen />, { store });
    expect(screen.getByLabelText('Evening check time').props.value).toBe('20:15');
    await act(async () => {
      await store.getState().deleteAllData();
    });
    expect(screen.getByLabelText('Evening check time').props.value).toBe('21:30');
    await fireEvent(screen.getByLabelText('Evening check time'), 'blur');
    expect(store.getState().settings.eveningCheck.time).toBe('21:30');
  });

  describe('typing in the time when the data is replaced', () => {
    const time = () => screen.getByLabelText('Evening check time');

    it('an invalid time and its error go when all data is deleted', async () => {
      const store = storeWithHabit();
      await renderWithProviders(<SettingsScreen />, { store });
      await fireEvent.changeText(time(), '99:99');
      await fireEvent(time(), 'blur');
      expect(screen.getByText('Pick a time like 21:00.')).toBeTruthy();
      await act(async () => {
        await store.getState().deleteAllData();
      });
      expect(time().props.value).toBe('21:30');
      expect(screen.queryByText('Pick a time like 21:00.')).toBeNull();
    });

    it.each([
      ['all data is deleted', (s: AppState) => s.deleteAllData()],
      [
        'a copy with the same time is restored',
        (s: AppState) =>
          s.applyBackup(
            {
              ...emptyBackup(clock.now()),
              data: {
                ...emptyBackup(clock.now()).data,
                settings: { 'settings.eveningCheck': { enabled: true, time: '21:30' } },
              },
            },
            { restoringPrevious: true },
          ),
      ],
    ])('an unsaved time goes when %s, and no later blur writes it', async (_, replace) => {
      const store = storeWithHabit();
      await renderWithProviders(<SettingsScreen />, { store });
      await fireEvent.changeText(time(), '20:15');
      // What the field's own teardown would call.
      const { onBlur } = time().props;
      await act(async () => {
        await replace(store.getState());
      });
      expect(time().props.value).toBe('21:30');
      await fireEvent(time(), 'blur');
      await act(async () => onBlur({ nativeEvent: {} }));
      expect(store.getState().settings.eveningCheck.time).toBe('21:30');
    });

    it('a log, a habit change, a reload or a new day keeps it', async () => {
      const repo = createFakeRepository();
      repo.createHabit(
        makeHabit({ id: 'read', createdOn: '2026-11-26' }),
        makeRevision({ habitId: 'read' }),
        null,
      );
      let now = new Date(2026, 10, 26, 9);
      const store = createAppStore(repo, { now: () => now });
      store.getState().init();
      await renderWithProviders(<SettingsScreen />, { store });
      await fireEvent.changeText(time(), '20:1');
      const changes: [string, () => void][] = [
        ['log', () => store.getState().logEntry('read', 5)],
        ['habit', () => store.getState().archive('read')],
        ['reload', () => store.getState().init()],
        [
          'day',
          () => {
            now = new Date(2026, 10, 27, 0, 1);
            store.getState().refreshToday();
          },
        ],
      ];
      for (const [name, change] of changes) {
        await act(async () => change());
        expect([name, time().props.value]).toEqual([name, '20:1']);
      }
    });

    it('a deletion that fails keeps it', async () => {
      const mockFs = jest.requireMock<{ __mock: { failNextWrite(): void } }>(
        'expo-file-system',
      ).__mock;
      const store = storeWithHabit();
      await renderWithProviders(<SettingsScreen />, { store });
      await fireEvent.changeText(time(), '20:1');
      mockFs.failNextWrite();
      await act(async () => {
        await expect(store.getState().deleteAllData()).rejects.toThrow();
      });
      expect(time().props.value).toBe('20:1');
    });
  });

  it('toggling back on shows the stored time and an unchanged blur does not write', async () => {
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    const field = screen.getByLabelText('Evening check time');
    await fireEvent.changeText(field, '99:99');
    await fireEvent(screen.getByLabelText('Evening check'), 'valueChange', false);
    await fireEvent(screen.getByLabelText('Evening check'), 'valueChange', true);
    expect(screen.getByLabelText('Evening check time').props.value).toBe('21:30');
    const before = store.getState().settings;
    await fireEvent(screen.getByLabelText('Evening check time'), 'blur');
    expect(store.getState().settings).toBe(before);
  });

  it('System theme follows the device scheme', async () => {
    mockScheme = 'dark';
    const store = storeWithHabit();
    await renderWithProviders(<SettingsScreen />, { store });
    const style = StyleSheet.flatten(screen.getByText('Settings').props.style);
    expect(style.color).toBe(palettes.dark.ink);
    mockScheme = 'light';
  });
});

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe('evening check switch contrast', () => {
  it.each(['light', 'dark'] as const)('off thumb stands out from the track in %s', (scheme) => {
    expect(contrast(palettes[scheme].inkMuted, palettes[scheme].track)).toBeGreaterThanOrEqual(3);
  });

  it('development builds link to the developer gallery', async () => {
    await renderWithProviders(<SettingsScreen />, { store: storeWithHabit() });
    await fireEvent.press(screen.getByRole('button', { name: 'Developer gallery' }));
    expect(mockPush).toHaveBeenCalledWith('/dev/gallery');
  });

  it('the About card replays how the app works', async () => {
    await renderWithProviders(<SettingsScreen />, { store: storeWithHabit() });
    const about = screen.getByTestId('form-group-About');
    await fireEvent.press(within(about).getByRole('button', { name: 'How Bad Habits works' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/onboarding', params: { mode: 'replay' } });
  });
});
