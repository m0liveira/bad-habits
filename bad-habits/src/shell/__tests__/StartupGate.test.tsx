import * as SplashScreen from 'expo-splash-screen';
import { Text } from 'react-native';
import { screen } from '@testing-library/react-native';
import { createAppStore, type AppState } from '@/state/store';
import { createFakeRepository } from '../../../test/fakeRepository';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { StartupGate } from '../StartupGate';

jest.mock('expo-splash-screen', () => ({
  hideAsync: jest.fn(async () => {}),
  preventAutoHideAsync: jest.fn(async () => {}),
}));

const clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };
const okFonts = { loaded: true, error: null };

function setup(opts: {
  migrations: { success: boolean; error?: Error };
  fonts?: { loaded: boolean; error: Error | null };
  initThrows?: boolean;
  onHandOver?: () => void;
}) {
  const store = createAppStore(createFakeRepository(), clock);
  const realInit = store.getState().init;
  store.setState({
    init: (): void => {
      if (opts.initThrows) throw new Error('bad json');
      realInit();
    },
  } as Partial<AppState>);
  return renderWithProviders(
    <StartupGate
      store={store}
      migrations={opts.migrations}
      fonts={opts.fonts ?? okFonts}
      onHandOver={opts.onHandOver}
    >
      <Text>child</Text>
    </StartupGate>,
    { store },
  );
}

describe('StartupGate', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders children and hides the splash once migrated and loaded', async () => {
    await setup({ migrations: { success: true } });
    expect(await screen.findByText('child')).toBeTruthy();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });

  it('tells the splash overlay when it hides the native splash, not before', async () => {
    const pending = jest.fn();
    await setup({ migrations: { success: false }, onHandOver: pending });
    expect(pending).not.toHaveBeenCalled();
    const ready = jest.fn();
    await setup({ migrations: { success: true }, onHandOver: ready });
    await screen.findAllByText('child');
    expect(ready).toHaveBeenCalledTimes(1);
    expect(ready).toHaveBeenCalledWith({ failed: false });
    const failed = jest.fn();
    await setup({ migrations: { success: false, error: new Error('x') }, onHandOver: failed });
    expect(failed).toHaveBeenCalledTimes(1);
    // An error screen gets the short splash, not the whole animation.
    expect(failed).toHaveBeenCalledWith({ failed: true });
  });

  it('keeps the splash while migrations are pending', async () => {
    await setup({ migrations: { success: false } });
    expect(screen.queryByText('child')).toBeNull();
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });

  it('shows the error screen and hides the splash on a migration error', async () => {
    await setup({ migrations: { success: false, error: new Error('migration broke') } });
    expect(await screen.findByText('migration broke')).toBeTruthy();
    expect(screen.queryByText('child')).toBeNull();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });

  it('shows the error screen when the store fails to load', async () => {
    await setup({ migrations: { success: true }, initThrows: true });
    expect(await screen.findByText('bad json')).toBeTruthy();
    expect(screen.queryByText('child')).toBeNull();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });

  it('proceeds on system fonts when fonts fail', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await setup({
      migrations: { success: true },
      fonts: { loaded: false, error: new Error('font') },
    });
    expect(await screen.findByText('child')).toBeTruthy();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
