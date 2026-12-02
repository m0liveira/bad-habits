import appJson from '../../../../app.json';
import { palettes } from '@/theme/tokens';
import {
  LOGO_GRID,
  LOGO_SAFE_RADIUS,
  logoShapes,
  SPLASH_IMAGE_WIDTH,
  SPLASH_WINDOW,
  type LogoShape,
} from '../logoShapes';

type Point = [number, number];

/** The points that bound a path: ends and control points (a curve lies inside them). */
function pathPoints(d: string): Point[] {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const points: Point[] = [];
  let at: Point = [0, 0];
  let start: Point = [0, 0];
  let i = 0;
  const num = () => Number(tokens[i++]);
  let cmd = '';
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    switch (cmd) {
      case 'M':
        at = [num(), num()];
        start = at;
        points.push(at);
        cmd = 'L';
        break;
      case 'L':
        at = [num(), num()];
        points.push(at);
        break;
      case 'H':
        at = [num(), at[1]];
        points.push(at);
        break;
      case 'V':
        at = [at[0], num()];
        points.push(at);
        break;
      case 'C': {
        const c1: Point = [num(), num()];
        const c2: Point = [num(), num()];
        at = [num(), num()];
        points.push(c1, c2, at);
        break;
      }
      case 'A': {
        // Logo arcs are half circles: bound them by the whole circle around their chord.
        const r = num();
        i += 4; // ry, rotation, large-arc, sweep
        const end: Point = [num(), num()];
        const mid: Point = [(at[0] + end[0]) / 2, (at[1] + end[1]) / 2];
        points.push(
          [mid[0] - r, mid[1] - r],
          [mid[0] + r, mid[1] - r],
          [mid[0] - r, mid[1] + r],
          [mid[0] + r, mid[1] + r],
          end,
        );
        at = end;
        break;
      }
      case 'Z':
        at = start;
        cmd = '';
        break;
      default:
        throw new Error(`Unsupported path command ${cmd} in ${d}`);
    }
  }
  return points;
}

function bounds(points: Point[]) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

const light = logoShapes('light');
const byId = (shapes: LogoShape[], id: string) => {
  const shape = shapes.find((s) => s.id === id);
  if (!shape) throw new Error(`no shape ${id}`);
  return shape;
};
const sproutIds = ['leafLeft', 'leafRight', 'eyeLeft', 'eyeRight'];
const safeMin = (LOGO_GRID - 66) / 2;
const safeMax = LOGO_GRID - safeMin;

describe('logoShapes', () => {
  it('has the background, stem, two leaves, two eyes and the ground', () => {
    expect(light.map((s) => s.id).sort()).toEqual(
      ['background', 'eyeLeft', 'eyeRight', 'ground', 'leafLeft', 'leafRight', 'stem'].sort(),
    );
  });

  it('keeps every shape inside the 108 grid, on whole units', () => {
    for (const shape of light) {
      const b = bounds(pathPoints(shape.d));
      expect(b.minX).toBeGreaterThanOrEqual(0);
      expect(b.minY).toBeGreaterThanOrEqual(0);
      expect(b.maxX).toBeLessThanOrEqual(LOGO_GRID);
      expect(b.maxY).toBeLessThanOrEqual(LOGO_GRID);
      for (const n of shape.d.match(/-?\d*\.?\d+/g) ?? []) expect(Number.isInteger(+n)).toBe(true);
    }
  });

  it('keeps the leaves and eyes inside the central 66-unit safe zone (square and circle)', () => {
    for (const id of sproutIds) {
      const points = pathPoints(byId(light, id).d);
      const b = bounds(points);
      expect(b.minX).toBeGreaterThanOrEqual(safeMin);
      expect(b.minY).toBeGreaterThanOrEqual(safeMin);
      expect(b.maxX).toBeLessThanOrEqual(safeMax);
      expect(b.maxY).toBeLessThanOrEqual(safeMax);
      for (const [x, y] of points) {
        expect(Math.hypot(x - LOGO_GRID / 2, y - LOGO_GRID / 2)).toBeLessThanOrEqual(
          LOGO_SAFE_RADIUS,
        );
      }
    }
  });

  it("keeps the ground's top inside the safe zone and the stem's foot under the ground", () => {
    const ground = pathPoints(byId(light, 'ground').d).filter(([, y]) => y < LOGO_GRID);
    const top = bounds(ground);
    expect(top.minY).toBeGreaterThanOrEqual(safeMin);
    expect(top.maxY).toBeLessThanOrEqual(safeMax);
    const stem = bounds(pathPoints(byId(light, 'stem').d));
    expect(stem.minX).toBeGreaterThanOrEqual(safeMin);
    expect(stem.maxX).toBeLessThanOrEqual(safeMax);
    expect(stem.minY).toBeGreaterThanOrEqual(safeMin);
    expect(stem.maxY).toBeGreaterThan(top.maxY);
  });

  it('draws the ground after the stem, so no rounded stem end shows', () => {
    const ids = light.map((s) => s.id);
    expect(ids.indexOf('ground')).toBeGreaterThan(ids.indexOf('stem'));
    expect(ids[0]).toBe('background');
  });

  it.each(['light', 'dark'] as const)('resolves the %s tokens', (scheme) => {
    const shapes = logoShapes(scheme);
    const p = palettes[scheme];
    expect(byId(shapes, 'background').color).toBe(p.bg);
    expect(byId(shapes, 'stem').color).toBe(p.primary);
    expect(byId(shapes, 'leafLeft').color).toBe(p.primary);
    expect(byId(shapes, 'eyeLeft').color).toBe(p.bg);
    expect(byId(shapes, 'ground').color).toBe(p.miss);
    expect(byId(shapes, 'ground').layer).toBe('ground');
  });

  it("matches app.json's splash: imageWidth and the dark variant", () => {
    const plugins: unknown[] = appJson.expo.plugins;
    const entry = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen');
    const splash = (entry as [string, unknown])[1] as {
      image: string;
      imageWidth: number;
      backgroundColor: string;
      dark: { image: string; backgroundColor: string };
    };
    expect(splash.imageWidth).toBe(SPLASH_IMAGE_WIDTH);
    expect(splash.image).toBe('./assets/splash-icon.png');
    expect(splash.backgroundColor).toBe(palettes.light.bg);
    expect(splash.dark).toEqual({
      image: './assets/splash-icon-dark.png',
      backgroundColor: palettes.dark.bg,
    });
    expect(SPLASH_WINDOW).toEqual({ x: 18, y: 18, size: 72 });
  });
});
