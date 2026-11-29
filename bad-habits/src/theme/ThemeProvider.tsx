import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useOptionalStoreApi } from '@/state/store';
import { duration, palettes, radius, size, space, typography, type Palette } from './tokens';

export interface Theme {
  scheme: 'light' | 'dark';
  colors: Palette;
  typography: typeof typography;
  space: typeof space;
  radius: typeof radius;
  size: typeof size;
  duration: typeof duration;
}

const ThemeContext = createContext<Theme | null>(null);

const noopSubscribe = (): (() => void) => () => {};

/** The theme setting from the store when one is provided, else 'system'. */
function useThemeSetting(): 'system' | 'light' | 'dark' {
  const store = useOptionalStoreApi();
  return useSyncExternalStore(store ? store.subscribe : noopSubscribe, () =>
    store ? store.getState().settings.theme : 'system',
  );
}

/**
 * Resolves the scheme: forcedScheme, then the stored setting, then the device
 * color scheme, then light.
 */
export function ThemeProvider(props: { children: ReactNode; forcedScheme?: 'light' | 'dark' }) {
  const setting = useThemeSetting();
  const system = useColorScheme();
  const scheme: 'light' | 'dark' =
    props.forcedScheme ?? (setting === 'system' ? (system === 'dark' ? 'dark' : 'light') : setting);
  const theme = useMemo<Theme>(
    () => ({ scheme, colors: palettes[scheme], typography, space, radius, size, duration }),
    [scheme],
  );
  return <ThemeContext.Provider value={theme}>{props.children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside a ThemeProvider');
  return theme;
}
