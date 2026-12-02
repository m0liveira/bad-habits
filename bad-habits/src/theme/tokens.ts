import type { TextStyle } from 'react-native';
import raw from '../../../design-system/bad-habits/tokens.json';
import { loraFamily } from './fontFamilies';

export type ColorToken =
  | 'bg'
  | 'surface'
  | 'surfaceSunken'
  | 'surfaceRaised'
  | 'border'
  | 'ink'
  | 'inkMuted'
  | 'primary'
  | 'onPrimary'
  | 'primarySoft'
  | 'track'
  | 'behind'
  | 'behindText'
  | 'miss'
  | 'danger'
  | 'error'
  | 'scrim';
export type Palette = Record<ColorToken, string>;
export type TypeVariant =
  'display' | 'title' | 'heading' | 'why' | 'body' | 'label' | 'overline' | 'caption';

type TokenGroup = Record<string, { $value: string }>;

/** Parses '16px' or '150ms' into a number. */
const num = (value: string): number => parseFloat(value);

function numbers<K extends string>(group: TokenGroup): Record<K, number> {
  return Object.fromEntries(
    Object.entries(group).map(([key, token]) => [key, num(token.$value)]),
  ) as Record<K, number>;
}

function palette(group: TokenGroup): Palette {
  return Object.fromEntries(
    Object.entries(group).map(([key, token]) => [key, token.$value]),
  ) as Palette;
}

export const palettes: { light: Palette; dark: Palette } = {
  light: palette(raw.color.light),
  dark: palette(raw.color.dark),
};

/** Annual recap cards: theme-independent colour blocks, `cards` in cycle order. */
export const recapColors: { ink: string; shape: string; cards: string[] } = {
  ink: raw.recapColor.ink.$value,
  shape: raw.recapColor.shape.$value,
  cards: [
    raw.recapColor.cards.green.$value,
    raw.recapColor.cards.amber.$value,
    raw.recapColor.cards.clay.$value,
    raw.recapColor.cards.forest.$value,
  ],
};

interface RawType {
  fontFamily: string;
  fontSize: string;
  lineHeight: string;
  fontWeight: number;
  fontStyle?: string;
  letterSpacing?: string;
  textTransform?: string;
}

function toTextStyle(t: RawType): TextStyle {
  const base: TextStyle = { fontSize: num(t.fontSize), lineHeight: num(t.lineHeight) };
  const extras: TextStyle = {
    ...(t.letterSpacing && { letterSpacing: num(t.letterSpacing) }),
    ...(t.textTransform && { textTransform: t.textTransform as TextStyle['textTransform'] }),
  };
  if (t.fontFamily === 'Lora') {
    // The weight is part of the Lora family name; a separate fontWeight would
    // make Android synthesize bold or miss the face.
    const fontFamily = loraFamily(t.fontWeight as 400 | 500 | 600, t.fontStyle === 'italic');
    return { ...base, fontFamily, ...extras };
  }
  // 'System' leaves fontFamily unset so the platform font (Roboto / SF Pro) applies.
  return { ...base, fontWeight: String(t.fontWeight) as TextStyle['fontWeight'], ...extras };
}

export const typography = Object.fromEntries(
  Object.entries(raw.typography).map(([key, token]) => [key, toTextStyle(token.$value as RawType)]),
) as Record<TypeVariant, TextStyle>;

export const space = numbers<'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'>(raw.space);
export const radius = numbers<'sm' | 'md' | 'lg' | 'pill'>(raw.radius);
export const size = numbers<
  | 'touchMin'
  | 'navBarHeight'
  | 'quickLog'
  | 'icon'
  | 'progressBar'
  | 'paceTickW'
  | 'paceTickH'
  | 'calendarCellMin'
  | 'recapNumber'
  | 'recapNumberLine'
>(raw.size);
export const duration = numbers<'fast' | 'log' | 'sheetEnter' | 'sheetExit' | 'reducedCrossfade'>(
  raw.duration,
);

/** Curves for UI motion, as cubic-bezier control points. */
export const easing = {
  out: raw.easing.out.$value as unknown as readonly [number, number, number, number],
};
