import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCREENS, cropBox } from '../screens';

describe('cropBox', () => {
  it('removes the status bar and the home indicator, keeping the width', () => {
    expect(cropBox(1280, 2856)).toEqual({ left: 0, top: 200, width: 1280, height: 2542 });
  });
});

describe('SCREENS', () => {
  it('lists the eight shots', () => {
    expect(SCREENS).toHaveLength(8);
  });

  it.skipIf(!existsSync('../docs/screenshots'))('has a source file for each', () => {
    for (const name of SCREENS) {
      expect(existsSync(`../docs/screenshots/${name}.png`), name).toBe(true);
    }
  });
});
