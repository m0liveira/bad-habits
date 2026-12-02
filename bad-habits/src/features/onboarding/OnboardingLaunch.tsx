import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useStore, type StoreApi } from 'zustand';
import { launchSourceAtStart } from '@/features/brand/launchSource';
import { SPLASH_TIMING } from '@/features/brand/SplashOverlay';
import type { AppState } from '@/state/store';
import { shouldShowOnboarding } from './onboardingGate';

type Decision = ReturnType<typeof shouldShowOnboarding>;

const FirstRunContext = createContext(false);

/**
 * Whether this launch opens on onboarding and it has not been left yet: the tabs then redirect to
 * `/onboarding?mode=first`, so onboarding is the root and Today never mounts under it.
 */
export function useOnboardingFirstRun(): boolean {
  return useContext(FirstRunContext);
}

/**
 * Decides once per launch, inside the startup gate (the store is loaded), whether onboarding
 * opens the app (see `shouldShowOnboarding`), and renders `children` (the app's stack) only once
 * that is known, so neither Today nor onboarding flashes first. Seen or with habits, that is at
 * once; a phone with habits is marked seen here. A fresh phone waits for the launch check (under
 * the splash); one that never answers gives up with the splash, showing Today and staying unseen.
 */
export function OnboardingLaunch({
  store,
  children,
}: {
  store: StoreApi<AppState>;
  children: ReactNode;
}) {
  const [decision, setDecision] = useState<Decision | null>(() => {
    const { onboardingSeen, bundles } = store.getState();
    const habitCount = Object.keys(bundles).length;
    // Only a fresh phone (unseen, no habits) needs to know what opened the app.
    if (!onboardingSeen && habitCount === 0) return null;
    return shouldShowOnboarding({ seen: onboardingSeen, habitCount, source: 'plain' });
  });
  const seen = useStore(store, (s) => s.onboardingSeen);

  useEffect(() => {
    if (decision !== null) return;
    let alive = true;
    void launchSourceAtStart().then((source) => {
      if (alive) setDecision(shouldShowOnboarding({ seen: false, habitCount: 0, source }));
    });
    const timer = setTimeout(() => {
      if (alive) setDecision('skip');
    }, SPLASH_TIMING.total);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [decision]);

  useEffect(() => {
    if (decision === 'markSeen') store.getState().markOnboardingSeen();
  }, [decision, store]);

  if (decision === null) return null;
  return (
    <FirstRunContext.Provider value={decision === 'show' && !seen}>
      {children}
    </FirstRunContext.Provider>
  );
}
