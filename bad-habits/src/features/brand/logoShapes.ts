import logo from '../../../../design-system/bad-habits/logo/logo.json';
import { palettes, type ColorToken } from '@/theme/tokens';

/**
 * The logo's geometry, from `design-system/bad-habits/logo/logo.json` (the master; the SVGs and
 * PNGs are rendered from it by `npm run brand:icons`).
 *
 * Grid: the 108-unit Android adaptive icon grid. Launchers show the central 72 units (cut to a
 * circle, squircle…) and only the central 66 are safe; the leaves and eyes stay inside a circle of
 * radius 33 around the centre (54, 54), the ground's top inside the 66 square.
 *
 * Native splash geometry (Android 12+, expo-splash-screen 58): the plugin draws `splash-icon.png`
 * at `imageWidth` dp, centred on a 288 dp canvas, and the system clips that canvas to a centred
 * circle of 192 dp (two thirds of 288). With `imageWidth` = 192 the PNG's square is exactly the
 * circle's bounding box: the circle is 192 dp across, centred in the window. The PNG holds
 * `SPLASH_WINDOW` (units 18 to 90, the round launcher icon's window), clipped to a circle of
 * radius 36 around (54, 54): 1 unit = 192 / 72 = 8/3 dp. `<Logo size={SPLASH_IMAGE_WIDTH}
 * clip="circle" />` draws exactly that.
 */
export const LOGO_GRID = 108;
export const LOGO_SAFE_RADIUS = 33;
export const SPLASH_WINDOW = { x: 18, y: 18, size: 72 } as const;
/** `imageWidth` of expo-splash-screen in app.json, in dp: the native splash circle's diameter. */
export const SPLASH_IMAGE_WIDTH = 192;

/** Where the stem meets the ground (the ground passes through (54, 80)): the sprout grows from here. */
export const SPROUT_FOOT_Y = 80;
/** The eyes' centre line, where a blink closes them. */
export const SPROUT_EYE_Y = 50;
/** The sprout's blink, shared by the splash and onboarding: ms to close and open, and how far shut. */
export const SPROUT_BLINK = { close: 90, open: 110, shut: 0.1 } as const;

export type LogoLayer = 'background' | 'ground' | 'sprout' | 'eyes';
type LogoFill = 'bg' | 'primary' | 'miss' | 'eye';

export interface LogoShape {
  id: string;
  d: string;
  layer: LogoLayer;
  color: string;
}

const fillToken: Record<LogoFill, ColorToken> = {
  bg: 'bg',
  primary: 'primary',
  miss: 'miss',
  eye: 'bg',
};

/** The logo's shapes in draw order, with the colours of `scheme`. */
export function logoShapes(scheme: 'light' | 'dark'): LogoShape[] {
  const palette = palettes[scheme];
  return logo.shapes.map((shape) => ({
    id: shape.id,
    d: shape.d,
    layer: shape.layer as LogoLayer,
    color: palette[fillToken[shape.fill as LogoFill]],
  }));
}
