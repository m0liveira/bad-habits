import { shouldShowOnboarding } from '../onboardingGate';
import type { LaunchSource } from '@/features/brand/launchSource';

const sources: LaunchSource[] = ['plain', 'notification', 'link'];

describe('shouldShowOnboarding', () => {
  it.each(sources)('skips once seen, with or without habits (%s)', (source) => {
    expect(shouldShowOnboarding({ seen: true, habitCount: 0, source })).toBe('skip');
    expect(shouldShowOnboarding({ seen: true, habitCount: 3, source })).toBe('skip');
  });

  it.each(sources)('marks a phone with habits seen without showing it (%s)', (source) => {
    expect(shouldShowOnboarding({ seen: false, habitCount: 1, source })).toBe('markSeen');
    expect(shouldShowOnboarding({ seen: false, habitCount: 40, source })).toBe('markSeen');
  });

  it.each(['notification', 'link'] as const)(
    'waits for an ordinary launch after a %s, staying unseen',
    (source) => {
      expect(shouldShowOnboarding({ seen: false, habitCount: 0, source })).toBe('skip');
    },
  );

  it('shows on a plain launch of a fresh phone', () => {
    expect(shouldShowOnboarding({ seen: false, habitCount: 0, source: 'plain' })).toBe('show');
  });
});
