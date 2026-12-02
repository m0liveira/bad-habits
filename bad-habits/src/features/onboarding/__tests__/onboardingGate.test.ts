import { remembersFreshPhone, shouldShowOnboarding } from '../onboardingGate';
import type { LaunchSource } from '@/features/brand/launchSource';

const sources: LaunchSource[] = ['plain', 'notification', 'link'];

describe('shouldShowOnboarding', () => {
  it.each(sources)('skips once seen, with or without habits (%s)', (source) => {
    for (const pending of [false, true]) {
      expect(shouldShowOnboarding({ seen: true, pending, habitCount: 0, source })).toBe('skip');
      expect(shouldShowOnboarding({ seen: true, pending, habitCount: 3, source })).toBe('skip');
    }
  });

  it.each(sources)(
    'marks an install from before onboarding (nothing stored) with habits seen without showing it (%s)',
    (source) => {
      expect(shouldShowOnboarding({ seen: false, pending: false, habitCount: 1, source })).toBe(
        'markSeen',
      );
      expect(shouldShowOnboarding({ seen: false, pending: false, habitCount: 40, source })).toBe(
        'markSeen',
      );
    },
  );

  it.each([0, 1, 5])(
    'a phone that started fresh (stored unseen) shows it on a plain launch, %i habits',
    (habitCount) => {
      expect(
        shouldShowOnboarding({ seen: false, pending: true, habitCount, source: 'plain' }),
      ).toBe('show');
    },
  );

  it.each(['notification', 'link'] as const)(
    'waits for an ordinary launch after a %s, staying unseen',
    (source) => {
      expect(shouldShowOnboarding({ seen: false, pending: false, habitCount: 0, source })).toBe(
        'skip',
      );
      expect(shouldShowOnboarding({ seen: false, pending: true, habitCount: 0, source })).toBe(
        'skip',
      );
      expect(shouldShowOnboarding({ seen: false, pending: true, habitCount: 2, source })).toBe(
        'skip',
      );
    },
  );

  it('shows on a plain launch of a fresh phone', () => {
    expect(
      shouldShowOnboarding({ seen: false, pending: false, habitCount: 0, source: 'plain' }),
    ).toBe('show');
  });
});

describe('remembersFreshPhone', () => {
  it('only an unseen phone with nothing stored and no habits is remembered as fresh', () => {
    expect(remembersFreshPhone({ seen: false, pending: false, habitCount: 0 })).toBe(true);
    expect(remembersFreshPhone({ seen: false, pending: true, habitCount: 0 })).toBe(false);
    expect(remembersFreshPhone({ seen: false, pending: false, habitCount: 1 })).toBe(false);
    expect(remembersFreshPhone({ seen: true, pending: false, habitCount: 0 })).toBe(false);
  });
});
