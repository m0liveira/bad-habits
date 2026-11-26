import { useEffect, useMemo } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { useTranslation } from 'react-i18next';
import { AppProviders } from '@/app/AppProviders';
import { AppStack } from '@/app/AppStack';
import { db, useDbMigrations } from '@/data/client';
import { createRepository } from '@/data/repository';
import { initI18n } from '@/i18n';
import { systemClock } from '@/lib/clock';
import { createAppStore } from '@/state/store';
import { useAppFonts } from '@/theme/fonts';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

initI18n();
void SplashScreen.preventAutoHideAsync();

function StartupError({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text variant="title">{t('errors.startupTitle')}</Text>
      <Text color="inkMuted">{message}</Text>
    </Screen>
  );
}

export default function RootLayout() {
  const store = useMemo(() => createAppStore(createRepository(db), systemClock), []);
  const fontsLoaded = useAppFonts();
  const { success, error } = useDbMigrations();
  const ready = fontsLoaded && success;

  // The store can only read once the schema exists.
  useEffect(() => {
    if (success) store.getState().init();
  }, [success, store]);

  // Hide the splash once everything is ready, or on a failure so the error shows.
  useEffect(() => {
    if ((ready && store.getState().ready) || error) void SplashScreen.hideAsync();
  }, [ready, error, store]);

  if (error) {
    return (
      <AppProviders store={store}>
        <StartupError message={error.message} />
      </AppProviders>
    );
  }
  if (!ready) return null;

  return (
    <AppProviders store={store}>
      <AppStack />
    </AppProviders>
  );
}
