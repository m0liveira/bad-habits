import { act, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createFakeRepository } from '../../../test/fakeRepository';
import { systemClock } from '@/lib/clock';
import { emptyBackup } from '@/backup/backupFile';
import { AppProviders } from '@/shell/AppProviders';
import { createAppStore, StoreProvider } from '@/state/store';
import { setAppNightMode } from '../../../modules/app-night-mode';
import { useAppNightMode } from '../useAppNightMode';

const setMode = jest.mocked(setAppNightMode);

function Probe() {
  useAppNightMode();
  return null;
}

function loadedStore(theme: 'system' | 'light' | 'dark') {
  const repo = createFakeRepository();
  repo.setSetting('settings.theme', theme);
  const store = createAppStore(repo, systemClock);
  store.getState().init();
  return store;
}

function backupWithTheme(theme: 'system' | 'light' | 'dark') {
  const file = emptyBackup(new Date());
  return { ...file, data: { ...file.data, settings: { 'settings.theme': theme } } };
}

async function mount(store: ReturnType<typeof createAppStore>) {
  await render(
    <StoreProvider store={store}>
      <Probe />
    </StoreProvider>,
  );
}

describe('useAppNightMode', () => {
  beforeEach(() => setMode.mockReset());
  afterEach(() => jest.restoreAllMocks());

  it('tells Android the stored theme at start', async () => {
    await mount(loadedStore('dark'));
    expect(setMode.mock.calls).toEqual([['dark']]);
  });

  it('waits for the store to load, so a start never passes through the default', async () => {
    const repo = createFakeRepository();
    repo.setSetting('settings.theme', 'light');
    const store = createAppStore(repo, systemClock);
    await mount(store);
    expect(setMode).not.toHaveBeenCalled();
    await act(() => store.getState().init());
    expect(setMode.mock.calls).toEqual([['light']]);
  });

  it('follows every change of the Theme setting', async () => {
    const store = loadedStore('system');
    await mount(store);
    await act(() => store.getState().setSetting('theme', 'light'));
    await act(() => store.getState().setSetting('theme', 'dark'));
    await act(() => store.getState().setSetting('theme', 'system'));
    expect(setMode.mock.calls).toEqual([['system'], ['light'], ['dark'], ['system']]);
  });

  it('follows a restore that changes the theme (Delete all resets it to system)', async () => {
    const store = loadedStore('dark');
    await mount(store);
    await act(async () => {
      await store.getState().applyBackup(backupWithTheme('light'));
    });
    await act(async () => {
      await store.getState().deleteAllData();
    });
    expect(setMode.mock.calls).toEqual([['dark'], ['light'], ['system']]);
  });

  it('does not call again for unrelated store changes', async () => {
    const store = loadedStore('light');
    await mount(store);
    await act(() => store.getState().setSetting('currency', 'USD'));
    await act(() => store.getState().refreshToday());
    await act(() => store.getState().toggleGroup('some-group'));
    // A restore that keeps the same theme reloads the settings but changes nothing.
    await act(async () => {
      await store.getState().applyBackup(backupWithTheme('light'));
    });
    expect(setMode.mock.calls).toEqual([['light']]);
  });

  it('logs a failing native call instead of throwing', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    setMode.mockImplementationOnce(() => {
      throw new Error('native failure');
    });
    await mount(loadedStore('dark'));
    expect(warn).toHaveBeenCalledWith(expect.any(String), expect.any(Error));
  });
});

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('AppProviders', () => {
  beforeEach(() => setMode.mockReset());

  it('mounts the hook, so the app keeps Android told', async () => {
    // AppProviders' own SafeAreaProvider renders nothing until it has insets, which only native
    // code sends; an outer provider with metrics hands it some.
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <AppProviders store={loadedStore('dark')}>
          <></>
        </AppProviders>
      </SafeAreaProvider>,
    );
    expect(setMode.mock.calls).toEqual([['dark']]);
  });
});

describe('setAppNightMode (the JS wrapper)', () => {
  function loadWrapper(native: unknown) {
    let wrapper!: typeof import('../../../modules/app-night-mode');
    jest.isolateModules(() => {
      jest.doMock('expo', () => ({ requireOptionalNativeModule: () => native }));
      wrapper = jest.requireActual('../../../modules/app-night-mode');
    });
    return wrapper;
  }

  afterEach(() => jest.dontMock('expo'));

  it('is a no-op when the native module is missing (Expo Go, iOS, tests)', () => {
    expect(() => loadWrapper(null).setAppNightMode('dark')).not.toThrow();
  });

  it('passes the mode to the native module when there is one', () => {
    const native = { setAppNightMode: jest.fn() };
    loadWrapper(native).setAppNightMode('light');
    expect(native.setAppNightMode).toHaveBeenCalledWith('light');
  });
});
