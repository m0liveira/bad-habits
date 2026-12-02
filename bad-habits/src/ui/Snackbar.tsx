import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme/ThemeProvider';
import { useLift } from './lift';
import { easeOut, useMotion } from './motion';
import { Text } from './Text';
import { Touchable } from './Touchable';

/** Sideways distance (dp) past which a swipe dismisses the snackbar. */
export const SWIPE_SIDE = 64;
/** Downward distance (dp) past which a swipe dismisses the snackbar. */
export const SWIPE_DOWN = 32;

/** Distance (dp) the notice rises from on entering, and sinks to on a timed exit. */
const ENTER_RISE = 16;
const EXIT_SINK = 8;

/** Distance from the screen's bottom edge: above the floating nav bar on tab screens. */
export function snackbarBottom(p: {
  insetBottom: number;
  aboveNavBar: boolean;
  navBarHeight: number;
  space: { sm: number; md: number; lg: number };
}): number {
  return p.aboveNavBar
    ? p.insetBottom + p.space.md + p.navBarHeight + p.space.sm
    : p.insetBottom + p.space.lg;
}

/** Whether a finished drag dismisses: sideways either way or down, never up. */
export function swipeDecision(dx: number, dy: number): 'dismiss' | 'back' {
  return Math.abs(dx) >= SWIPE_SIDE || dy >= SWIPE_DOWN ? 'dismiss' : 'back';
}

/**
 * Bottom message with an optional action (e.g. Undo). Hides itself after `durationMs`, or on a
 * swipe or the close button; none of those runs the action. `aboveNavBar` lifts it clear of the
 * floating tab bar on tab screens.
 */
export function Snackbar(p: {
  message: string;
  actionLabel?: string;
  onAction?(): void;
  visible: boolean;
  onHide(): void;
  durationMs?: number;
  aboveNavBar?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, radius, space, size, duration } = useTheme();
  const lift = useLift();
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  const onHide = useRef(p.onHide);
  useEffect(() => {
    onHide.current = p.onHide;
  });
  const hidden = useRef(false);
  // Set once a timeout or the close button has started the fade-out. Undo still works then.
  const leaving = useRef(false);
  // Set once a swipe has committed: the fly-out is under way and the notice is as good as gone.
  const swiped = useRef(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { width: windowWidth } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // The entrance and the timed exit: fade, plus a short rise and sink unless motion is reduced.
  const opacity = useSharedValue(0);
  const rise = useSharedValue(motion.reduced ? 0 : ENTER_RISE);
  const { visible, message, durationMs = 5000 } = p;
  const { reduced } = motion;

  const hide = useCallback(() => {
    if (hidden.current) return;
    hidden.current = true;
    onHide.current();
  }, []);

  // A timeout or the close button: play the exit, then hide. Unmounting clears the timer.
  const dismiss = useCallback(() => {
    if (hidden.current || leaving.current) return;
    leaving.current = true;
    const exit = reduced ? duration.reducedCrossfade : duration.fast;
    opacity.set(withTiming(0, { duration: exit, easing: easeOut }));
    if (!reduced) rise.set(withTiming(EXIT_SINK, { duration: exit, easing: easeOut }));
    leaveTimer.current = setTimeout(hide, exit);
  }, [hide, reduced, duration.reducedCrossfade, duration.fast, opacity, rise]);

  // A new showing (or a new message) gets a fresh guard, a fresh position and a fresh timer.
  useEffect(() => {
    if (!visible) return undefined;
    hidden.current = false;
    leaving.current = false;
    swiped.current = false;
    x.set(0);
    y.set(0);
    const enter = reduced ? duration.reducedCrossfade : duration.log;
    opacity.set(0);
    opacity.set(withTiming(1, { duration: enter, easing: easeOut }));
    if (!reduced) {
      rise.set(ENTER_RISE);
      rise.set(withTiming(0, { duration: enter, easing: easeOut }));
    }
    const timer = setTimeout(dismiss, durationMs);
    return () => {
      clearTimeout(timer);
      clearTimeout(leaveTimer.current);
    };
  }, [visible, durationMs, message, dismiss, reduced, duration, opacity, rise, x, y]);

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        // Runs on gesture events, never during render; refs are only read then.
        // eslint-disable-next-line react-hooks/refs
        .onUpdate((e) => {
          if (swiped.current || leaving.current) return;
          x.set(e.translationX);
          y.set(Math.max(0, e.translationY));
        })
        // Runs on the gesture end, never during render; `hide` reads refs only then.
        // eslint-disable-next-line react-hooks/refs
        .onEnd((e, success) => {
          if (swiped.current || leaving.current) return;
          if (!success || swipeDecision(e.translationX, e.translationY) === 'back') {
            x.set(withSpring(0));
            y.set(withSpring(0));
            return;
          }
          if (motion.reduced) {
            hide();
            return;
          }
          swiped.current = true;
          const dir = Math.abs(e.translationX) >= SWIPE_SIDE ? Math.sign(e.translationX) : 0;
          x.set(withTiming(dir * windowWidth, { duration: motion.exit }));
          if (dir === 0) y.set(withTiming(windowWidth, { duration: motion.exit }));
          leaveTimer.current = setTimeout(hide, motion.exit);
        }),
    [hide, motion.reduced, motion.exit, windowWidth, x, y],
  );

  const moved = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: x.get() }, { translateY: y.get() + rise.get() }],
  }));

  if (!visible) return null;
  return (
    <GestureDetector gesture={swipe}>
      <Animated.View
        testID="snackbar"
        accessibilityLiveRegion="polite"
        style={[
          {
            position: 'absolute',
            left: space.lg,
            right: space.lg,
            bottom: snackbarBottom({
              insetBottom: insets.bottom,
              aboveNavBar: p.aboveNavBar ?? false,
              navBarHeight: size.navBarHeight,
              space,
            }),
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: radius.md,
            paddingLeft: space.lg,
            minHeight: size.touchMin,
          },
          lift,
          moved,
        ]}
      >
        <Text variant="body" style={{ flex: 1, paddingVertical: space.sm }}>
          {message}
        </Text>
        {p.actionLabel ? (
          <Touchable
            accessibilityRole="button"
            onPress={() => {
              if (!swiped.current) p.onAction?.();
            }}
            style={{ justifyContent: 'center', paddingHorizontal: space.md }}
          >
            <Text variant="label" color="primary">
              {p.actionLabel}
            </Text>
          </Touchable>
        ) : null}
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('common.dismiss')}
          onPress={dismiss}
          style={{ alignItems: 'center', justifyContent: 'center' }}
        >
          <X size={size.icon} color={colors.inkMuted} />
        </Touchable>
      </Animated.View>
    </GestureDetector>
  );
}
