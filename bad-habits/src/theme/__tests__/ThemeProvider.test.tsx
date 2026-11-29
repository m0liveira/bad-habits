import { render, screen } from '@testing-library/react-native';
import * as RN from 'react-native';
import { createFakeRepository } from '../../../test/fakeRepository';
import { systemClock } from '@/lib/clock';
import { createAppStore, StoreProvider } from '@/state/store';
import { ThemeProvider, useTheme } from '../ThemeProvider';

function Probe() {
  return <RN.Text testID="scheme">{useTheme().scheme}</RN.Text>;
}

function storeWith(theme: 'system' | 'light' | 'dark') {
  const store = createAppStore(createFakeRepository(), systemClock);
  store.setState({ settings: { ...store.getState().settings, theme } });
  return store;
}

describe('ThemeProvider', () => {
  afterEach(() => jest.restoreAllMocks());

  const scheme = () => screen.getByTestId('scheme').props.children;

  it('lets forcedScheme beat the store setting', async () => {
    await render(
      <StoreProvider store={storeWith('dark')}>
        <ThemeProvider forcedScheme="light">
          <Probe />
        </ThemeProvider>
      </StoreProvider>,
    );
    expect(scheme()).toBe('light');
  });

  it('uses an explicit store setting', async () => {
    await render(
      <StoreProvider store={storeWith('dark')}>
        <ThemeProvider>
          <Probe />
        </ThemeProvider>
      </StoreProvider>,
    );
    expect(scheme()).toBe('dark');
  });

  it('follows the device scheme when the store says system', async () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    await render(
      <StoreProvider store={storeWith('system')}>
        <ThemeProvider>
          <Probe />
        </ThemeProvider>
      </StoreProvider>,
    );
    expect(scheme()).toBe('dark');
  });

  it('falls back to light without a store or device scheme', async () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue(null);
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(scheme()).toBe('light');
  });

  it('throws from useTheme outside a provider', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<Probe />)).rejects.toThrow('useTheme must be used inside a ThemeProvider');
  });
});
