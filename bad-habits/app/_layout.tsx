import { useMemo } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { AppProviders } from '@/shell/AppProviders';
import { AppStack } from '@/shell/AppStack';
import { NotificationsBridge } from '@/shell/NotificationsBridge';
import { RecapAutoOpen } from '@/shell/RecapAutoOpen';
import { StartupGate } from '@/shell/StartupGate';
import { db, useDbMigrations } from '@/data/client';
import { createRepository } from '@/data/repository';
import { initI18n } from '@/i18n';
import { systemClock } from '@/lib/clock';
import { createAppStore } from '@/state/store';
import { useAppFonts } from '@/theme/fonts';

initI18n();
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const repo = useMemo(() => createRepository(db), []);
  const store = useMemo(() => createAppStore(repo, systemClock), [repo]);
  const fonts = useAppFonts();
  const migrations = useDbMigrations();
  return (
    <AppProviders store={store}>
      <StartupGate store={store} migrations={migrations} fonts={fonts}>
        <NotificationsBridge store={store} repo={repo} />
        <RecapAutoOpen store={store} repo={repo} />
        <AppStack />
      </StartupGate>
    </AppProviders>
  );
}
