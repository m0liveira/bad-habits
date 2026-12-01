import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { Check, Plus } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { hapticLight, hapticTick } from '@/lib/feedback';
import { useTheme } from '@/theme/ThemeProvider';
import { HOLD_CANCEL_SLOP, HOLD_START_MS, isOffButton, nextTickMs } from './holdCount';
import { useMotion } from './motion';
import { Text } from './Text';
import { Touchable } from './Touchable';

/**
 * The log button on a habit: a 44dp rounded square (48dp touch target through `hitSlop`) with "+"
 * for every measure and a check mark for Yes/No; it fills once the period is done. Springs from
 * 0.92 to 1 on press and gives a light haptic.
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
  const color = p.done ? colors.onPrimary : colors.primary;
  const Glyph = p.glyph === 'check' ? Check : Plus;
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
    // Before the long press, Android fails the pan past the touch slop (8dp) but activates it at
    // exactly that distance; a longer one keeps a drag a scroll. Not on iOS, where a distance makes
    // the recognizer wait for more fingers until it is met, which the long press never resets.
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
              backgroundColor: p.done ? colors.primary : colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Glyph
              testID={p.glyph === 'check' ? 'icon-check' : 'icon-plus'}
              size={size.icon}
              strokeWidth={1.75}
              color={color}
            />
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
