import { useEffect, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { StatusBar } from 'expo-status-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { StoreApi } from 'zustand';
import { StoreProvider, type AppState } from '@/state/store';
import { useDayRollover } from '@/state/useDayRollover';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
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

/**
 * The status bar icons for the app's resolved theme: Android does not recreate the activity when
 * its night mode changes, so a Theme change made in the open app would leave them as they were.
 * Set as the default style rather than mounted as a `<StatusBar>`, so a screen's own status bar
 * (the year in review) wins while it shows and the default comes back when it closes. (A mounted
 * one would also schedule an end-of-frame update on every mount and unmount, which hangs the
 * tests that run the whole app on fake timers.)
 */
function ThemedStatusBar() {
  const { scheme } = useTheme();
  useEffect(() => {
    StatusBar.setStyle(scheme === 'dark' ? 'light' : 'dark');
  }, [scheme]);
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
                <ThemedStatusBar />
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
