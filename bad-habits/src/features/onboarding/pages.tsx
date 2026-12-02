import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Check, Quote } from 'lucide-react-native';
import { Logo } from '@/features/brand/Logo';
import {
  SPLASH_WINDOW,
  SPROUT_BLINK,
  SPROUT_EYE_Y,
  SPROUT_FOOT_Y,
} from '@/features/brand/logoShapes';
import { useTheme } from '@/theme/ThemeProvider';
import {
  EaseIn,
  LINEAR,
  ONBOARDING_MOTION as M,
  POP,
  useEntrance,
  type PageState,
} from './entrance';

/** The art's height in dp: small enough that a 360×640 dp screen fits it, the words and the buttons. */
export const ART_SIZE = 120;

/**
 * Each page's art: `active` while its page is the current one; it plays each time that turns true.
 * `hold`: the last page change was Next or Back (see `PageState`).
 */
export type ArtProps = PageState;

const DOT_RING = 3;

/** dp per logo unit, the circle (logo units 18 to 90) drawn ART_SIZE across. */
const UNIT = ART_SIZE / SPLASH_WINDOW.size;
/** The sprout is this small before it grows (never 0: a zero scale is not invertible). */
const SEED = 0.02;
const BLINK_LENGTH = SPROUT_BLINK.close + SPROUT_BLINK.open;
/** Where in the blink's progress the eyes are shut. */
const BLINK_SHUT_AT = SPROUT_BLINK.close / BLINK_LENGTH;

/** The eyes' height through a blink, from its 0 → 1 progress: open, shut, open again. */
function blinkScale(q: number): number {
  'worklet';
  const depth = 1 - SPROUT_BLINK.shut;
  return q < BLINK_SHUT_AT
    ? 1 - depth * (q / BLINK_SHUT_AT)
    : SPROUT_BLINK.shut + depth * ((q - BLINK_SHUT_AT) / (1 - BLINK_SHUT_AT));
}

/**
 * The sprout as the native splash shows it, the first thing seen at launch. It grows out of its
 * ground (scaled from its foot, under the ground layer) and blinks once, as on the splash.
 */
function HelloArt(page: ArtProps) {
  const grow = useEntrance(page, 0, M.hello.grow);
  const blink = useEntrance(page, M.hello.blinkAt, BLINK_LENGTH, LINEAR);
  const growStyle = useAnimatedStyle(() => ({
    transform: [{ scale: SEED + (1 - SEED) * grow.value }],
  }));
  const blinkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blinkScale(blink.value) }] }));
  const layer = (parts: Parameters<typeof Logo>[0]['parts']) => (
    <Logo size={ART_SIZE} clip="circle" parts={parts} />
  );
  const centre = ART_SIZE / 2;
  return (
    <View style={{ width: ART_SIZE, height: ART_SIZE }}>
      <View style={StyleSheet.absoluteFill}>{layer(['background'])}</View>
      <Animated.View
        testID="art-sprout"
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: [centre, (SPROUT_FOOT_Y - SPLASH_WINDOW.y) * UNIT, 0] },
          growStyle,
        ]}
      >
        {layer(['sprout'])}
        <Animated.View
          testID="art-eyes"
          style={[
            StyleSheet.absoluteFill,
            { transformOrigin: [centre, (SPROUT_EYE_Y - SPLASH_WINDOW.y) * UNIT, 0] },
            blinkStyle,
          ]}
        >
          {layer(['eyes'])}
        </Animated.View>
      </Animated.View>
      <View style={StyleSheet.absoluteFill}>{layer(['ground'])}</View>
    </View>
  );
}

/** One step of the staircase, rising out of the baseline (its column clips it). */
function Step(p: { i: number; here: number; page: PageState; delay: number; clip: number }) {
  const { colors, radius, space } = useTheme();
  const rise = useEntrance(p.page, p.delay, M.levels.rise);
  const clip = p.clip;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - rise.value) * clip }],
  }));
  const dot = space.md + 2 * DOT_RING;
  const current = p.i === p.here;
  return (
    <View style={{ height: clip, justifyContent: 'flex-end', overflow: 'hidden' }}>
      <Animated.View
        testID={`art-step-${p.i}`}
        style={[
          {
            width: space['3xl'],
            height: space['2xl'] + p.i * space.lg,
            borderRadius: radius.sm,
            backgroundColor: current
              ? colors.primary
              : p.i < p.here
                ? colors.primarySoft
                : colors.track,
          },
          style,
        ]}
      >
        {current ? (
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
      </Animated.View>
    </View>
  );
}

/**
 * Detail's staircase, four steps rising, the third the current one (dot on top). The steps rise
 * one by one, the current step last.
 */
function LevelsArt(page: ArtProps) {
  const { space } = useTheme();
  const here = 2;
  const steps = [0, 1, 2, 3];
  // Room for the tallest step and the current step's dot above it.
  const clip = space['2xl'] + 3 * space.lg + space.md + DOT_RING;
  let order = 0;
  const delays = steps.map((i) => (i === here ? M.levels.currentAt : M.levels.stagger * order++));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
      {steps.map((i) => (
        <Step key={i} i={i} here={here} page={page} delay={delays[i]} clip={clip} />
      ))}
    </View>
  );
}

type Day = 'hit' | 'miss' | 'comeback';

/** One day cell: a hit fills in, the miss appears as a hollow ring, the comeback pops in. */
function DayCell(p: { day: Day; i: number; page: PageState; delay: number }) {
  const { colors, radius, space } = useTheme();
  const comeback = p.day === 'comeback';
  const show = useEntrance(
    p.page,
    p.delay,
    comeback ? M.misses.pop : M.misses.fill,
    comeback ? POP : undefined,
  );
  const day = p.day;
  const style = useAnimatedStyle(() => {
    const v = show.value;
    if (day === 'miss') return { opacity: v };
    // A hit settles from a little smaller; the comeback grows from nothing, overshooting a touch.
    const scale = day === 'comeback' ? SEED + (1 - SEED) * v : 0.6 + 0.4 * v;
    return { opacity: Math.min(1, v), transform: [{ scale }] };
  });
  const cell = { width: space['3xl'], height: space['3xl'] + space.sm };
  return (
    <View style={cell}>
      <Animated.View
        testID={`art-day-${p.i}`}
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius.sm,
            borderWidth: 2,
            borderColor: day === 'miss' ? colors.miss : 'transparent',
            backgroundColor:
              day === 'hit' ? colors.primarySoft : comeback ? colors.primary : undefined,
            alignItems: 'center',
            justifyContent: 'center',
          },
          style,
        ]}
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
        ) : comeback ? (
          <Check
            testID="art-comeback-check"
            size={space.lg}
            strokeWidth={2.5}
            color={colors.onPrimary}
          />
        ) : null}
      </Animated.View>
    </View>
  );
}

/**
 * A week as Detail's calendar draws it: kept days filled with a dot, one miss a hollow ring, and
 * the day after it, the comeback, a green check. The days fill in turn; the comeback pops in last.
 */
function MissesArt(page: ArtProps) {
  const { space } = useTheme();
  const days: readonly Day[] = ['hit', 'hit', 'miss', 'comeback', 'hit', 'hit', 'hit'];
  let order = 0;
  const delays = days.map((d) =>
    d === 'comeback' ? M.misses.comebackAt : M.misses.stagger * order++,
  );
  return (
    <View style={{ flexDirection: 'row', gap: space.xs }}>
      {days.map((day, i) => (
        <DayCell key={i} day={day} i={i} page={page} delay={delays[i]} />
      ))}
    </View>
  );
}

/** A habit's why and identity lines, as quiet bars under a quote mark, written in one by one. */
function WhyArt(page: ArtProps) {
  const { colors, radius, space, size } = useTheme();
  const bar = (i: number, delay: number, width: number, color: string) => (
    <EaseIn
      testID={`art-line-${i}`}
      page={page}
      delay={delay}
      duration={M.why.length}
      dx={-space.sm}
      style={{ width, height: space.sm, borderRadius: radius.pill, backgroundColor: color }}
    />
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
        {bar(0, M.why.firstAt, space['4xl'] * 3, colors.primarySoft)}
        {bar(1, M.why.secondAt, space['4xl'] * 2, colors.track)}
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
