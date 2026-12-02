import type { LaunchSource } from '@/features/brand/launchSource';

/**
 * What the launch does about onboarding. Seen: nothing. A phone with habits (an install from
 * before onboarding existed, like the author's): marked seen silently, never shown. A start from a
 * notification or a link: what was tapped comes first, and onboarding waits, still unseen, for
 * the next plain launch. Otherwise, a fresh phone opened from the launcher: shown.
 */
export function shouldShowOnboarding(a: {
  seen: boolean;
  habitCount: number;
  source: LaunchSource;
}): 'show' | 'markSeen' | 'skip' {
  if (a.seen) return 'skip';
  if (a.habitCount > 0) return 'markSeen';
  if (a.source !== 'plain') return 'skip';
  return 'show';
}
