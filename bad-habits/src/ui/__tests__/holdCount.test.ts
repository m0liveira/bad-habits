import { HOLD_CANCEL_SLOP, HOLD_START_MS, isOffButton, nextTickMs } from '../holdCount';

describe('hold timing', () => {
  it('starts after 400ms and cancels 24dp off the button', () => {
    expect(HOLD_START_MS).toBe(400);
    expect(HOLD_CANCEL_SLOP).toBe(24);
  });

  it.each([
    [1, 333],
    [9, 333],
    [10, 120],
    [50, 120],
  ])('waits after %i for %i ms', (count, ms) => {
    expect(nextTickMs(count)).toBe(ms);
  });
});

describe('isOffButton', () => {
  it.each([
    ['the centre', 22, 22],
    ['the near edge', 0, 0],
    ['the far edge', 44, 44],
    ['24 past the left', -24, 22],
    ['24 past the top', 22, -24],
    ['24 past the right', 68, 22],
    ['24 past the bottom', 22, 68],
  ])('is on the button at %s', (_name, x, y) => {
    expect(isOffButton(x, y, 44)).toBe(false);
  });

  it.each([
    ['left', -25, 22],
    ['top', 22, -25],
    ['right', 69, 22],
    ['bottom', 22, 69],
  ])('is off the button 25 past the %s', (_name, x, y) => {
    expect(isOffButton(x, y, 44)).toBe(true);
  });
});
