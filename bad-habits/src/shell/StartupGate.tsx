import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { useTranslation } from 'react-i18next';
import type { StoreApi } from 'zustand';
import type { AppState } from '@/state/store';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

function StartupError({ error }: { error: Error }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text variant="title">{t('errors.startupTitle')}</Text>
      <Text variant="body" color="inkMuted">
        {t('errors.startupBody')}
      </Text>
      <Text variant="caption" color="inkMuted">
        {error.message}
      </Text>
    </Screen>
  );
}

/**
 * Holds the splash until the schema exists and the store has loaded, then renders `children`.
 * A migration or store-load failure shows an error screen instead; a font failure is not
 * fatal (the app runs on system fonts). Never renders a blank screen once the splash is gone.
 * Must render inside the theme and store providers. `onHandOver` runs once, when it hides the
 * native splash (the animated splash starts then); `failed` when it hands over to the error screen.
 */
export function StartupGate({
  store,
  migrations,
  fonts,
  onHandOver,
  children,
}: {
  store: StoreApi<AppState>;
  migrations: { success: boolean; error?: Error };
  fonts: { loaded: boolean; error: Error | null };
  onHandOver?: (handOver: { failed: boolean }) => void;
  children: ReactNode;
}) {
  const [initialized, setInitialized] = useState(false);
  const [initError, setInitError] = useState<Error | null>(null);

  // Loading the store is a one-off sync with an external system, so setting state here is intended.
  useEffect(() => {
    if (!migrations.success) return;
    try {
      store.getState().init();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInitialized(true);
    } catch (e) {
      setInitError(e instanceof Error ? e : new Error(String(e)));
    }
  }, [migrations.success, store]);

  useEffect(() => {
    if (fonts.error) console.warn('Fonts failed to load; using system fonts.', fonts.error);
  }, [fonts.error]);

  const error = migrations.error ?? initError;
  const fontsSettled = fonts.loaded || fonts.error !== null;
  const ready = !error && initialized && fontsSettled;

  const failed = !!error;
  const handedOver = ready || failed;
  const onHandOverRef = useRef(onHandOver);
  useEffect(() => {
    onHandOverRef.current = onHandOver;
  });
  useEffect(() => {
    if (!handedOver) return;
    void SplashScreen.hideAsync().catch(() => {});
    onHandOverRef.current?.({ failed });
    // Once: `handedOver` never goes back, and `failed` is known by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handedOver]);

  if (error) return <StartupError error={error} />;
  return ready ? <>{children}</> : null;
}
