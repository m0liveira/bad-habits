import { useMemo, useState } from 'react';
import { isRunningInExpoGo } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { SPLASH_TIMING, SplashOverlay } from '@/features/brand/SplashOverlay';
import { SplashGone } from '@/features/brand/splashGone';
import { OnboardingLaunch } from '@/features/onboarding/OnboardingLaunch';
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
// The native splash fades out above the animated splash's identical first frame, which holds
// still a little longer than this. Expo Go shows its own splash and refuses options.
if (!isRunningInExpoGo()) {
  SplashScreen.setOptions({ duration: SPLASH_TIMING.nativeFade, fade: true });
}

export default function RootLayout() {
  const repo = useMemo(() => createRepository(db), []);
  const store = useMemo(() => createAppStore(repo, systemClock), [repo]);
  const fonts = useAppFonts();
  const migrations = useDbMigrations();
  const [handOver, setHandOver] = useState<{ failed: boolean } | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  return (
    <AppProviders store={store}>
      {/* Onboarding's first page waits under the splash until it has gone. */}
      <SplashGone.Provider value={splashDone}>
        <StartupGate store={store} migrations={migrations} fonts={fonts} onHandOver={setHandOver}>
          <OnboardingLaunch store={store}>
            <NotificationsBridge store={store} repo={repo} />
            <RecapAutoOpen store={store} repo={repo} />
            <AppStack />
          </OnboardingLaunch>
        </StartupGate>
      </SplashGone.Provider>
      {/* Drawn from the first render, so it is already under the native splash when that goes. */}
      {/* Over the error screen it only holds briefly and crossfades. */}
      {!splashDone && (
        <SplashOverlay
          ready={handOver !== null}
          brief={handOver?.failed ?? false}
          onDone={() => setSplashDone(true)}
        />
      )}
    </AppProviders>
  );
}
