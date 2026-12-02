import { View } from 'react-native';
import { Quote } from 'lucide-react-native';
import { Logo } from '@/features/brand/Logo';
import { useTheme } from '@/theme/ThemeProvider';

/** The art's height in dp: small enough that a 360×640 dp screen fits it, the words and the buttons. */
export const ART_SIZE = 120;

const DOT_RING = 3;

/** The sprout as the native splash shows it, the first thing seen at launch. */
function HelloArt() {
  return <Logo size={ART_SIZE} clip="circle" />;
}

/** Detail's staircase, four steps rising, the third the current one (dot on top). */
function LevelsArt() {
  const { colors, radius, space } = useTheme();
  const here = 2;
  const dot = space.md + 2 * DOT_RING;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={{
            width: space['3xl'],
            height: space['2xl'] + i * space.lg,
            borderRadius: radius.sm,
            backgroundColor:
              i === here ? colors.primary : i < here ? colors.primarySoft : colors.track,
          }}
        >
          {i === here ? (
            <View
              style={{
                position: 'absolute',
                top: -(dot - DOT_RING),
                alignSelf: 'center',
                width: dot,
                height: dot,
                borderRadius: radius.pill,
                borderWidth: DOT_RING,
                borderColor: colors.bg,
                backgroundColor: colors.primary,
              }}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** A week as Detail's calendar draws it: kept days filled with a dot, one miss a hollow ring. */
function MissesArt() {
  const { colors, radius, space } = useTheme();
  const days = ['hit', 'hit', 'miss', 'hit', 'hit', 'hit', 'hit'] as const;
  return (
    <View style={{ flexDirection: 'row', gap: space.xs }}>
      {days.map((day, i) => (
        <View
          key={i}
          style={{
            width: space['3xl'],
            height: space['3xl'] + space.sm,
            borderRadius: radius.sm,
            borderWidth: 2,
            borderColor: day === 'miss' ? colors.miss : 'transparent',
            backgroundColor: day === 'hit' ? colors.primarySoft : undefined,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {day === 'hit' ? (
            <View
              style={{
                width: space.sm,
                height: space.sm,
                borderRadius: radius.pill,
                backgroundColor: colors.primary,
              }}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** A habit's why and identity lines, as quiet bars under a quote mark. */
function WhyArt() {
  const { colors, radius, space, size } = useTheme();
  const bar = (width: number, color: string) => (
    <View style={{ width, height: space.sm, borderRadius: radius.pill, backgroundColor: color }} />
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <Quote size={size.icon} strokeWidth={1.75} color={colors.primary} />
      <View style={{ gap: space.md, justifyContent: 'center' }}>
        {bar(space['4xl'] * 3, colors.primarySoft)}
        {bar(space['4xl'] * 2, colors.track)}
      </View>
    </View>
  );
}

/** The four pages in order: hello, gradual levels, gentle misses, your why. */
export const PAGES = [
  { title: 'onboarding.helloTitle', body: 'onboarding.helloBody', Art: HelloArt },
  { title: 'onboarding.levelsTitle', body: 'onboarding.levelsBody', Art: LevelsArt },
  { title: 'onboarding.missesTitle', body: 'onboarding.missesBody', Art: MissesArt },
  { title: 'onboarding.whyTitle', body: 'onboarding.whyBody', Art: WhyArt },
] as const;
