import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { hapticLight, hapticTick } from '@/lib/feedback';
import { useTheme } from '@/theme/ThemeProvider';
import { HOLD_CANCEL_SLOP, HOLD_START_MS, isOffButton, nextTickMs } from './holdCount';
import { easeOut, useMotion } from './motion';
import { CHECK_DELAY_MS, CHECK_DRAW_MS, CHECK_LENGTH, fillDuration } from './quickLogMotion';
import { Text } from './Text';
import { Touchable } from './Touchable';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The log button on a habit: a 44dp rounded square (48dp touch target through `hitSlop`) with "+"
 * for every measure and a check mark for Yes/No; it fills once the period is done. Springs from
 * 0.92 to 1 on press and gives a light haptic. Becoming done fades the fill in and redraws the check;
 * nothing animates on first render.
 *
 * With `hold`, keeping the finger down counts up to `max` in a bubble beside the button. Releasing
 * commits the number shown, once; sliding off, or leaving the app, drops it. The hold activating
 * cancels the press natively, so `onPress` never runs for it.
 */
export function QuickLogButton(p: {
  glyph: 'check' | 'plus';
  done: boolean;
  onPress(): void;
  accessibilityLabel: string;
  testID?: string;
  hold?: {
    max: number;
    onCommit(count: number): void;
    onAddAmount(): void;
    addAmountLabel: string;
  };
}) {
  const { colors, radius, size, space } = useTheme();
  const { reduced } = useMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  // 0 = not done, 1 = done; starts at the mounted state so nothing animates on first render.
  const progress = useSharedValue(p.done ? 1 : 0);
  const dashOffset = useSharedValue(0);
  const checkOpacity = useSharedValue(1);
  const wasDone = useRef(p.done);
  const isCheck = p.glyph === 'check';
  useEffect(() => {
    if (wasDone.current === p.done) return;
    wasDone.current = p.done;
    progress.set(
      withTiming(p.done ? 1 : 0, {
        duration: fillDuration(p.done, reduced),
        ...(!reduced && { easing: easeOut }),
      }),
    );
    if (!isCheck || !p.done) return;
    if (reduced) {
      checkOpacity.set(0);
      checkOpacity.set(withTiming(1, { duration: fillDuration(true, true) }));
    } else {
      dashOffset.set(CHECK_LENGTH);
      dashOffset.set(
        withDelay(CHECK_DELAY_MS, withTiming(0, { duration: CHECK_DRAW_MS, easing: easeOut })),
      );
    }
  }, [p.done, reduced, isCheck, progress, dashOffset, checkOpacity]);
  const fill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [colors.primarySoft, colors.primary]),
  }));
  const glyphColor = (v: number) => {
    'worklet';
    return interpolateColor(v, [0, 1], [colors.primary, colors.onPrimary]);
  };
  const plusProps = useAnimatedProps(() => ({ stroke: glyphColor(progress.get()) }));
  const checkProps = useAnimatedProps(() => ({
    stroke: glyphColor(progress.get()),
    strokeDashoffset: dashOffset.get(),
    opacity: checkOpacity.get(),
  }));
  const slop = Math.max(0, (size.touchMin - size.quickLog) / 2);

  const { hold } = p;
  const canHold = hold !== undefined;
  const latestHold = useRef(hold);
  useEffect(() => {
    latestHold.current = hold;
  });
  // The ref is the count itself, moved in step with the state that draws it. Null: not holding.
  const count = useRef<number | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    count.current = null;
    setShown(null);
  }, []);

  const pan = useMemo(() => {
    const show = (n: number) => {
      count.current = n;
      setShown(n);
      hapticTick();
      if (n < (latestHold.current?.max ?? 0)) {
        timer.current = setTimeout(() => show(n + 1), nextTickMs(n));
      }
    };
    const gesture = Gesture.Pan()
      .enabled(canHold)
      .activateAfterLongPress(HOLD_START_MS)
      // The same 48dp target as the button, so a press on its rim can become a hold too.
      .hitSlop(slop)
      .runOnJS(true)
      // Runs on gesture events, never during render; refs are only read then.
      // eslint-disable-next-line react-hooks/refs
      .onStart(() => {
        clearTimeout(timer.current);
        if ((latestHold.current?.max ?? 0) >= 1) show(1);
      })
      // eslint-disable-next-line react-hooks/refs
      .onUpdate((e) => {
        if (count.current !== null && isOffButton(e.x, e.y, size.quickLog)) stop();
      })
      // eslint-disable-next-line react-hooks/refs
      .onEnd((e, success) => {
        const total = count.current;
        stop();
        if (!success || total === null || isOffButton(e.x, e.y, size.quickLog)) return;
        latestHold.current?.onCommit(total);
      })
      // eslint-disable-next-line react-hooks/refs
      .onFinalize(stop);
    // Android only: before the long press, Android fails the pan past the touch slop (8dp) but
    // activates it at exactly that distance; a longer one keeps a drag a scroll. iOS is left as it
    // is, and not verified on a device.
    if (Platform.OS === 'android') gesture.minDistance(HOLD_CANCEL_SLOP);
    return gesture;
  }, [canHold, size.quickLog, slop, stop]);

  const holding = shown !== null;
  useEffect(() => {
    if (!holding) return undefined;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stop();
    });
    return () => sub.remove();
  }, [holding, stop]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      count.current = null;
    },
    [],
  );

  return (
    // A row, so the bubble's width is not limited to the button's.
    <View style={{ width: size.quickLog, flexDirection: 'row', alignItems: 'center' }}>
      <GestureDetector gesture={pan}>
        <Animated.View collapsable={false} style={animated}>
          <Touchable
            accessibilityRole="button"
            accessibilityLabel={p.accessibilityLabel}
            accessibilityState={{ selected: p.done }}
            accessibilityActions={
              hold ? [{ name: 'addAmount', label: hold.addAmountLabel }] : undefined
            }
            onAccessibilityAction={
              hold
                ? (e) => {
                    if (e.nativeEvent.actionName === 'addAmount') hold.onAddAmount();
                  }
                : undefined
            }
            testID={p.testID}
            minSize={size.quickLog}
            hitSlop={slop}
            radius={radius.md}
            // The resting background is primarySoft, so the default ripple would not show.
            rippleColor={colors.border}
            onPressIn={() => {
              if (!reduced) scale.set(0.92);
            }}
            onPressOut={() => {
              if (!reduced) scale.set(withSpring(1));
            }}
            onPress={() => {
              hapticLight();
              p.onPress();
            }}
            style={{
              width: size.quickLog,
              height: size.quickLog,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { borderRadius: radius.md }, fill]}
            />
            {isCheck ? (
              <Svg testID="icon-check" width={size.icon} height={size.icon} viewBox="0 0 24 24">
                <AnimatedPath
                  d="M20 6 9 17l-5-5"
                  fill="none"
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={CHECK_LENGTH}
                  animatedProps={checkProps}
                />
              </Svg>
            ) : (
              <Svg testID="icon-plus" width={size.icon} height={size.icon} viewBox="0 0 24 24">
                {['M5 12h14', 'M12 5v14'].map((d) => (
                  <AnimatedPath
                    key={d}
                    d={d}
                    fill="none"
                    strokeWidth={1.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    animatedProps={plusProps}
                  />
                ))}
              </Svg>
            )}
          </Touchable>
        </Animated.View>
      </GestureDetector>
      {hold && shown !== null ? (
        // Outside the button's view: it must not move with the press spring.
        <View
          testID="hold-bubble"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute',
            right: size.quickLog + space.sm,
            backgroundColor: colors.primary,
            borderRadius: radius.sm,
            paddingHorizontal: space.sm,
            paddingVertical: space.xs,
          }}
        >
          <Text variant="label" color="onPrimary" numeric numberOfLines={1}>
            {`+${shown}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
