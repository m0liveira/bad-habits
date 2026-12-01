import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInRight,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { formatAmount } from '@/lib/format';
import type { AppSettings } from '@/state/store';
import { useTheme } from '@/theme/ThemeProvider';
import { recapColors } from '@/theme/tokens';
import { CrispSvg } from '@/ui/CrispSvg';
import { HabitIcon } from '@/ui/HabitIcon';
import { useMotion } from '@/ui/motion';
import { Text } from '@/ui/Text';
import type { RecapCard } from './recapModel';

const COUNT_MS = 900;
const DRIFT_MS = 14000;
const SHAPE_OPACITY = 0.12;
const STEP_STAGGER_MS = 80;
const MAX_STEPS = 8;

const ink = { color: recapColors.ink };
const easeOut = (p: number): number => 1 - (1 - p) ** 3;

/** `target` counted up from 0 over COUNT_MS; the final value at once when not animating. */
function useCountUp(target: number | null, animate: boolean): number | null {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!animate || target === null) return;
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / COUNT_MS);
      setValue(Math.round(target * easeOut(p)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, animate]);
  return animate && target !== null ? value : target;
}

/** A soft translucent circle that drifts back and forth behind the card. */
function Shape(p: {
  size: number;
  top: number;
  left: number;
  drift: number;
  scale: number;
  animate: boolean;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (p.animate) {
      t.set(
        withRepeat(
          withTiming(1, { duration: DRIFT_MS, easing: Easing.inOut(Easing.sin) }),
          -1,
          true,
        ),
      );
    } else {
      t.set(0);
    }
  }, [p.animate, t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: t.value * p.drift }, { translateY: t.value * p.drift * 0.6 }],
  }));
  const r = p.size / 2;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', top: p.top, left: p.left }, style]}
    >
      <CrispSvg size={p.size} scale={p.scale}>
        {(drawn) => (
          <Svg width={drawn} height={drawn} viewBox={`0 0 ${p.size} ${p.size}`}>
            <Circle cx={r} cy={r} r={r} fill={recapColors.shape} opacity={SHAPE_OPACITY} />
          </Svg>
        )}
      </CrispSvg>
    </Animated.View>
  );
}

/** The growth card's levels as rising steps, the level reached brightest. */
function Steps(p: { levels: number; animate: boolean }) {
  const { radius, space } = useTheme();
  const count = Math.min(p.levels + 1, MAX_STEPS);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: space.sm,
        height: space['4xl'] * 2,
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <Animated.View
          key={i}
          testID={`recap-step-${i}`}
          entering={p.animate ? FadeInDown.delay(i * STEP_STAGGER_MS) : undefined}
          style={{
            width: space['2xl'],
            height: `${((i + 1) / count) * 100}%`,
            borderRadius: radius.sm,
            backgroundColor: recapColors.ink,
            opacity: i === count - 1 ? 1 : 0.35 + (0.4 * i) / count,
          }}
        />
      ))}
    </View>
  );
}

/**
 * One recap card: a block of the card's colour with two shapes drifting behind, the overline,
 * the big number counting up (Lora), the line, and the card's extras (icon, steps, comparison).
 * The whole card reads as one sentence (`card.a11y`). With reduced motion it shows its final state.
 *
 * `variant="share"` is the still image for sharing: the final state at once, laid out in the
 * given `frame` instead of the window, with `footer` below the content. Its text ignores the
 * phone's font size, so the image is the same on every phone.
 */
export function RecapCardView(p: {
  card: RecapCard;
  currency: AppSettings['currency'];
  variant?: 'story' | 'share';
  /** `scale` is how much larger or smaller the frame is drawn. */
  frame?: { width: number; height: number; scale: number };
  footer?: string;
  /**
   * Space kept clear above and below for controls drawn over the card. The content then sits
   * between them, centred when it fits and scrolling when it does not.
   */
  reserve?: { top: number; bottom: number };
}) {
  const { card } = p;
  const motion = useMotion();
  const share = p.variant === 'share';
  const animate = !motion.reduced && !share;
  const { space, size } = useTheme();
  const screenSize = useWindowDimensions();
  const { width, height } = p.frame ?? screenSize;
  const scale = p.frame?.scale ?? 1;
  const value = useCountUp(card.bigValue, animate);
  const big = value === null ? card.big : formatAmount(value, 'count', p.currency);
  const body = (
    <>
      {card.icon ? (
        <HabitIcon icon={card.icon} size="lg" tile={false} tint={recapColors.ink} scale={scale} />
      ) : null}
      <Text variant="overline" allowFontScaling={!share} style={ink}>
        {card.overline}
      </Text>
      {big !== null ? (
        <Text
          variant="display"
          numeric
          allowFontScaling={!share}
          style={[ink, { fontSize: size.recapNumber, lineHeight: size.recapNumberLine }]}
        >
          {big}
        </Text>
      ) : null}
      {card.ladder ? <Steps levels={card.ladder.levels} animate={animate} /> : null}
      <Text variant="title" allowFontScaling={!share} style={ink}>
        {card.line}
      </Text>
      {card.compare ? (
        <View style={{ gap: space.sm, marginTop: space.md }}>
          {card.compare.map((row) => (
            <View
              key={row.label}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingVertical: space.sm,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderColor: recapColors.shape,
              }}
            >
              <Text variant="body" allowFontScaling={!share} style={[ink, { flex: 1 }]}>
                {row.label}
              </Text>
              <Text variant="body" numeric allowFontScaling={!share} style={ink}>
                {row.last}
              </Text>
              <Text variant="heading" numeric allowFontScaling={!share} style={ink}>
                {row.now}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: card.color, overflow: 'hidden' }]}>
      <Shape
        size={width * 0.9}
        top={-width * 0.2}
        left={width * 0.45}
        drift={space['3xl']}
        scale={scale}
        animate={animate}
      />
      <Shape
        size={width * 0.7}
        top={height * 0.6}
        left={-width * 0.25}
        drift={-space['2xl']}
        scale={scale}
        animate={animate}
      />
      <Animated.View
        entering={
          share
            ? undefined
            : animate
              ? FadeInRight.duration(motion.enter)
              : FadeIn.duration(motion.enter)
        }
        accessible
        accessibilityLabel={card.a11y}
        style={
          p.reserve
            ? { flex: 1, paddingTop: p.reserve.top, paddingBottom: p.reserve.bottom }
            : [
                { justifyContent: 'center', paddingHorizontal: space['2xl'], gap: space.lg },
                // The share text keeps its height, so it can't spill over the footer below it.
                share ? { flexGrow: 1, flexShrink: 0 } : { flex: 1 },
              ]
        }
      >
        {p.reserve ? (
          <ScrollView
            testID="recap-last-scroll"
            // The card's own label already reads the text; this keeps it from being read twice.
            importantForAccessibility="no-hide-descendants"
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingHorizontal: space['2xl'],
              gap: space.lg,
            }}
          >
            {body}
          </ScrollView>
        ) : (
          body
        )}
      </Animated.View>
      {p.footer ? (
        <Text
          variant="overline"
          allowFontScaling={!share}
          style={[
            ink,
            { paddingTop: space.lg, paddingBottom: space['2xl'], paddingHorizontal: space['2xl'] },
          ]}
        >
          {p.footer}
        </Text>
      ) : null}
    </View>
  );
}
