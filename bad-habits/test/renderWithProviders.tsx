import type { ReactElement } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { StoreApi } from 'zustand';
import { initI18n } from '@/i18n';
import type { Clock } from '@/lib/clock';
import { createAppStore, StoreProvider, type AppState } from '@/state/store';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { createFakeRepository } from './fakeRepository';

const fixedClock: Clock = { now: () => new Date(2026, 10, 26, 9, 0, 0) };

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** Renders `ui` inside every app provider; the default store is an initialised fake-repo store. */
export async function renderWithProviders(
  ui: ReactElement,
  opts: { store?: StoreApi<AppState>; scheme?: 'light' | 'dark' } = {},
) {
  initI18n();
  const store = opts.store ?? createAppStore(createFakeRepository(), fixedClock);
  if (!opts.store) store.getState().init();
  const wrap = (node: ReactElement) => (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StoreProvider store={store}>
          <ThemeProvider forcedScheme={opts.scheme}>
            <I18nextProvider i18n={i18next}>
              <BottomSheetModalProvider>{node}</BottomSheetModalProvider>
            </I18nextProvider>
          </ThemeProvider>
        </StoreProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
  const result = await render(wrap(ui));
  // Re-rendering must keep the providers around the new element.
  return { ...result, rerender: (next: ReactElement) => result.rerender(wrap(next)) };
}
