import type { TextStyle } from 'react-native';
import raw from '../../../design-system/bad-habits/tokens.json';
import { loraFamily } from './fonts';

export type ColorToken =
  | 'bg'
  | 'surface'
  | 'surfaceSunken'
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
  return {
    fontSize: num(t.fontSize),
    lineHeight: num(t.lineHeight),
    fontWeight: String(t.fontWeight) as TextStyle['fontWeight'],
    // 'System' is left unset so the platform font (Roboto / SF Pro) applies.
    ...(t.fontFamily === 'Lora' && {
      fontFamily: loraFamily(t.fontWeight as 400 | 500 | 600, t.fontStyle === 'italic'),
    }),
    ...(t.letterSpacing && { letterSpacing: num(t.letterSpacing) }),
    ...(t.textTransform && { textTransform: t.textTransform as TextStyle['textTransform'] }),
  };
}

export const typography = Object.fromEntries(
  Object.entries(raw.typography).map(([key, token]) => [key, toTextStyle(token.$value as RawType)]),
) as Record<TypeVariant, TextStyle>;

export const space = numbers<'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'>(raw.space);
export const radius = numbers<'sm' | 'md' | 'lg' | 'pill'>(raw.radius);
export const size = numbers<
  'touchMin' | 'quickLog' | 'icon' | 'progressBar' | 'paceTickW' | 'paceTickH' | 'calendarCellMin'
>(raw.size);
export const duration = numbers<'fast' | 'log' | 'sheetEnter' | 'sheetExit' | 'reducedCrossfade'>(
  raw.duration,
);
