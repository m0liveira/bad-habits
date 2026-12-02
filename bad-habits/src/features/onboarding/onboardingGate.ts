import type { LaunchSource } from '@/features/brand/launchSource';

/**
 * Where the phone stands with onboarding (`onboarding.seen`): `seen` when it is stored true;
 * `pending` when it is stored false, that is, the phone was fresh (unseen, no habits) when the app
 * first decided; neither when nothing is stored, an install from before onboarding existed.
 */
export interface OnboardingStanding {
  seen: boolean;
  pending: boolean;
  habitCount: number;
}

/**
 * What the launch does about onboarding. Seen: nothing. An install from before onboarding with
 * habits (like the author's): marked seen silently, never shown. A phone that started fresh keeps
 * waiting for it even once it has habits (a shared habit saved before the first plain launch). A
 * start from a notification or a link: what was tapped comes first, and onboarding waits, still
 * unseen, for the next plain launch. Otherwise, opened from the launcher: shown.
 */
export function shouldShowOnboarding(
  a: OnboardingStanding & { source: LaunchSource },
): 'show' | 'markSeen' | 'skip' {
  if (a.seen) return 'skip';
  if (a.habitCount > 0 && !a.pending) return 'markSeen';
  if (a.source !== 'plain') return 'skip';
  return 'show';
}

/**
 * Whether this launch stores the phone as fresh (`onboarding.seen` false): the first time an
 * unseen phone with nothing stored and no habits is seen, whatever opened the app.
 */
export function remembersFreshPhone(a: OnboardingStanding): boolean {
  return !a.seen && !a.pending && a.habitCount === 0;
}
