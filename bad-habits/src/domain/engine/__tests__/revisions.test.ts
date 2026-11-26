import { makeRevision } from '../../../../test/factories';
import { revisionInEffect } from '../revisions';

describe('revisionInEffect', () => {
  const first = makeRevision({ id: 'a', effectiveFrom: '2026-11-01' });
  const second = makeRevision({ id: 'b', effectiveFrom: '2026-11-16' });

  it('picks the newest revision that has started, in any order', () => {
    expect(revisionInEffect([second, first], '2026-11-20').id).toBe('b');
    expect(revisionInEffect([first, second], '2026-11-16').id).toBe('b');
    expect(revisionInEffect([first, second], '2026-11-15').id).toBe('a');
  });

  it('falls back to the earliest revision before any has started', () => {
    expect(revisionInEffect([second, first], '2026-10-01').id).toBe('a');
  });

  it('prefers the later of two revisions on the same day', () => {
    const replaced = makeRevision({ id: 'c', effectiveFrom: '2026-11-16' });
    expect(revisionInEffect([first, second, replaced], '2026-11-20').id).toBe('c');
  });

  it('throws without revisions', () => {
    expect(() => revisionInEffect([], '2026-11-20')).toThrow();
  });
});
