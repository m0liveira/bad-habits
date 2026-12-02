import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import type { HabitState } from '@/domain/engine';
import { formatAmount, formatAmountUnit } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { useMotion } from '@/ui/motion';
import { Text } from '@/ui/Text';

const STAGGER_MS = 60;
const DOT_RING = 3;
const MAX_TOTAL_MS = 900;
export const POP_SPRING = { damping: 14, stiffness: 220 };
export const POP_SCALE = 1.06;

/** When the last step has finished fading in: the moment the current step pops. */
export function staircaseFillMs(steps: number, enterMs: number): number {
  return Math.min((steps - 1) * STAGGER_MS, MAX_TOTAL_MS - enterMs) + enterMs;
}

/**
 * The levels as steps: they rise left to right for build up and descend for cut down.
 * Passed steps are `primarySoft`, the current step is `primary` with a dot on top (a `bg`
 * ring), future steps are `track`. The value under each step is muted, the current one in
 * ink and semibold; TalkBack reads the current step as "you are here". With `animate` the
 * steps fade in one after another (60ms apart, within 900ms in all); reduced motion gives one
 * short crossfade for every step. With `pop` too, the current step then pops once (scale 1 to
 * 1.06 and back) when the fill ends; reduced motion gives no pop.
 */
export function Staircase(p: {
  state: HabitState;
  currency: AppSettings['currency'];
  animate?: boolean;
  /** Pops the current step once the fill ends (Finish only). */
  pop?: boolean;
  /** What a count habit counts: shown once, on the last step, and in every step's label. */
  unit?: string | null;
  unitOne?: string | null;
}) {
  const motion = useMotion();
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const { ladder, levelIndex, kind, measure } = p.state;
  // The pop is a vertical scale from the bar's base, so the step grows upward and never past the
  // screen's right edge.
  const popY = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: popY.get() }] }));
  const doPop = !!p.animate && !!p.pop && !motion.reduced;
  const steps = ladder.length;
  const enterMs = motion.enter;
  useEffect(() => {
    if (!doPop) return;
    popY.set(
      withDelay(
        staircaseFillMs(steps, enterMs),
        withSequence(withSpring(POP_SCALE, POP_SPRING), withSpring(1, POP_SPRING)),
      ),
    );
    // Once, on mount: the pop belongs to the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dot = space.md + 2 * DOT_RING;
  // Every bar stands in a frame as tall as the tallest bar, so the bars share one floor even when
  // a label below wraps to two lines ("30 pages", "€1,000" at a large font).
  const floor = space['2xl'] + (ladder.length - 1) * space.lg;
  // The dot is a sibling of the bar, not a child: a child would be squashed by the pop's scaleY.
  // It rides the bar's top instead: the top moves by (scaleY - 1) × the bar's height.
  const hereHeight =
    space['2xl'] + (kind === 'cut_down' ? ladder.length - 1 - levelIndex : levelIndex) * space.lg;
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -hereHeight * (popY.get() - 1) }],
  }));
  // Each step (its bar, and the dot on the current step) fades in with the same delay.
  const enteringFor = (i: number) =>
    p.animate
      ? FadeIn.delay(
          motion.reduced ? 0 : Math.min(i * STAGGER_MS, MAX_TOTAL_MS - motion.enter),
        ).duration(motion.enter)
      : undefined;
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingTop: dot }}
    >
      {ladder.map((target, i) => {
        const here = i === levelIndex;
        const rank = kind === 'cut_down' ? ladder.length - 1 - i : i;
        const isLast = i === ladder.length - 1;
        const withUnit = formatAmountUnit(target, measure, p.currency, p.unit, t, p.unitOne);
        const text = isLast ? withUnit : formatAmount(target, measure, p.currency);
        const label = t(here ? 'detail.stepLabelHere' : 'detail.stepLabel', {
          level: i + 1,
          target: withUnit,
        });
        const barHeight = space['2xl'] + rank * space.lg;
        const bar = {
          alignSelf: 'stretch' as const,
          height: barHeight,
          transformOrigin: 'bottom' as const,
          borderRadius: radius.sm,
          backgroundColor: here
            ? colors.primary
            : i < levelIndex
              ? colors.primarySoft
              : colors.track,
        };
        return (
          <View
            key={i}
            accessible
            accessibilityLabel={label}
            style={{ flex: 1, alignItems: 'center', gap: space.xs }}
          >
            <View
              testID={`step-floor-${i}`}
              style={{ alignSelf: 'stretch', height: floor, justifyContent: 'flex-end' }}
            >
              <Animated.View
                testID={`step-${i}`}
                entering={enteringFor(i)}
                style={here && doPop ? [bar, popStyle] : bar}
              />
              {here ? (
                <Animated.View
                  testID="step-dot"
                  entering={enteringFor(i)}
                  style={[
                    {
                      position: 'absolute',
                      top: floor - barHeight - (dot - DOT_RING),
                      alignSelf: 'center',
                      width: dot,
                      height: dot,
                      borderRadius: radius.pill,
                      borderWidth: DOT_RING,
                      borderColor: colors.bg,
                      backgroundColor: colors.primary,
                    },
                    dotStyle,
                  ]}
                />
              ) : null}
            </View>
            <Text
              variant="caption"
              color={here ? 'ink' : 'inkMuted'}
              numeric
              style={[{ textAlign: 'center' }, here ? { fontWeight: '600' } : null]}
            >
              {text}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
