import { fillDuration } from '../quickLogMotion';

describe('fillDuration', () => {
  it('fills in 220ms and fades back in 150ms', () => {
    expect(fillDuration(true, false)).toBe(220);
    expect(fillDuration(false, false)).toBe(150);
  });

  it('crossfades in 120ms with reduced motion', () => {
    expect(fillDuration(true, true)).toBe(120);
    expect(fillDuration(false, true)).toBe(120);
  });
});
