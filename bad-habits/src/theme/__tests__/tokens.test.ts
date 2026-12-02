import {
  duration,
  easing,
  palettes,
  recapColors,
  space,
  typography,
  type ColorToken,
} from '../tokens';

const colorTokens: ColorToken[] = [
  'bg',
  'surface',
  'surfaceSunken',
  'surfaceRaised',
  'border',
  'ink',
  'inkMuted',
  'primary',
  'onPrimary',
  'primarySoft',
  'track',
  'behind',
  'behindText',
  'miss',
  'danger',
  'error',
  'scrim',
];

describe('tokens', () => {
  it('exposes the palette values', () => {
    expect(palettes.light.bg).toBe('#F6F1E7');
    expect(palettes.dark.primary).toBe('#8FB998');
  });

  it('defines every color token in both palettes', () => {
    for (const token of colorTokens) {
      expect(palettes.light[token]).toEqual(expect.any(String));
      expect(palettes.dark[token]).toEqual(expect.any(String));
    }
  });

  it('converts overline to numbers and leaves the system font unset', () => {
    expect(typography.overline).toEqual({
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '600',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
    });
    expect(typography.overline).not.toHaveProperty('fontFamily');
  });

  it('maps the italic serif to the Lora italic family', () => {
    expect(typography.why.fontFamily).toBe('Lora_400Regular_Italic');
  });

  it('parses space and duration units', () => {
    expect(space.lg).toBe(16);
    expect(duration.reducedCrossfade).toBe(120);
  });

  it('exposes the ease-out curve', () => {
    expect(easing.out).toEqual([0.23, 1, 0.32, 1]);
  });

  it('uses weight-specific Lora families without fontWeight for serif variants', () => {
    expect(typography.display.fontFamily).toBe('Lora_600SemiBold');
    expect(typography.title.fontFamily).toBe('Lora_600SemiBold');
    expect(typography.heading.fontFamily).toBe('Lora_500Medium');
    for (const v of ['display', 'title', 'heading', 'why'] as const) {
      expect(typography[v].fontFamily).toMatch(/^Lora_/);
      expect(typography[v]).not.toHaveProperty('fontWeight');
    }
  });
});

describe('recapColors', () => {
  it('exposes four recap card colours and their ink', () => {
    expect(recapColors.cards).toHaveLength(4);
    expect(recapColors.ink).toBe('#FBF8F2');
  });
});
