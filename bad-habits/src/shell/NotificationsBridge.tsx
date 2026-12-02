import type { StoreApi } from 'zustand';
import type { Repository } from '@/data/repository';
import { useOnboardingFirstRun } from '@/features/onboarding/OnboardingLaunch';
import { useNotifications } from '@/notifications/useNotifications';
import type { AppState } from '@/state/store';

/**
 * Mount once the store has loaded: keeps notifications scheduled and handles their taps. On a
 * fresh phone the first-launch permission request waits until onboarding is left.
 */
export function NotificationsBridge(p: { store: StoreApi<AppState>; repo: Repository }) {
  useNotifications(p.store, p.repo, !useOnboardingFirstRun());
  return null;
}
