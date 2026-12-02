import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { StoreApi } from 'zustand';
import { StoreProvider, type AppState } from '@/state/store';
import { useDayRollover } from '@/state/useDayRollover';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { useAppNightMode } from '@/theme/useAppNightMode';

/** Keeps `today` fresh for as long as the provider tree is mounted. */
function DayRollover() {
  useDayRollover();
  return null;
}

/** Keeps Android's night mode for the app on the Theme setting (the native splash follows it). */
function AppNightMode() {
  useAppNightMode();
  return null;
}

/** Every app-wide provider, in one place so routes can be rendered the same way in tests. */
export function AppProviders({
  store,
  children,
}: {
  store: StoreApi<AppState>;
  children: ReactNode;
}) {
  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <StoreProvider store={store}>
            <ThemeProvider>
              <BottomSheetModalProvider>
                <DayRollover />
                <AppNightMode />
                {children}
              </BottomSheetModalProvider>
            </ThemeProvider>
          </StoreProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
