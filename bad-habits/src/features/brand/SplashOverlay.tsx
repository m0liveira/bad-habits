import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { duration } from '@/theme/tokens';
import { CrispSvg } from '@/ui/CrispSvg';
import { useMotion } from '@/ui/motion';
import { launchSourceAtStart, type LaunchSource } from './launchSource';
import {
  LOGO_GRID,
  logoShapes,
  SPLASH_IMAGE_WIDTH,
  SPLASH_WINDOW,
  SPROUT_BLINK,
  SPROUT_EYE_Y,
  SPROUT_FOOT_Y,
  type LogoShape,
} from './logoShapes';

/** dp per logo unit at the native splash's size (8/3). */
export const SPLASH_UNIT = SPLASH_IMAGE_WIDTH / SPLASH_WINDOW.size;

const CENTRE = LOGO_GRID / 2;
/** The native window's radius in logo units (36). */
const WINDOW_RADIUS = SPLASH_WINDOW.size / 2;
/** How much taller and wider the sprout grows. */
const GROW = { x: 1.05, y: 1.12 } as const;
/** The square the sprout is drawn in, grown or not, in logo units (its foot hides under ground). */
const SPROUT_BOX = { x: 22, y: 22, size: 64 } as const;
/** Top of the ground layer, in logo units: just above the ground's highest point. */
const GROUND_TOP = 78;

/**
 * Milliseconds from the hand-over (the startup gate hiding the native splash). The native splash
 * fades out over `nativeFade` (set in app/_layout) above an identical picture, and the overlay
 * holds still a little longer (`handOver`), so nothing moves under the fade; then the circle
 * opens, the sprout grows, it blinks, and the overlay fades. Reduced motion: a short hold, then
 * the crossfade.
 */
export const SPLASH_TIMING = (() => {
  const nativeFade = 200;
  const handOver = 300;
  const fadeAt = 1200;
  const fade = 300;
  const reducedFadeAt = 500;
  return {
    nativeFade,
    handOver,
    openAt: handOver,
    open: 600,
    growAt: 450,
    grow: 450,
    blinkAt: 950,
    blinkClose: SPROUT_BLINK.close,
    blinkOpen: SPROUT_BLINK.open,
    fadeAt,
    fade,
    total: fadeAt + fade,
    reducedFadeAt,
    reducedTotal: reducedFadeAt + duration.reducedCrossfade,
  };
})();

/**
 * The overlay's stage: at least the whole window (the window can exclude system bars the native
 * splash covers, so the screen size counts too), centred on the window like the native splash.
 * `reach` is the distance from the centre to a corner, in logo units.
 */
export function splashStage(
  window: { width: number; height: number },
  screen: { width: number; height: number } = window,
) {
  const width = Math.ceil(Math.max(window.width, screen.width));
  const height = Math.ceil(Math.max(window.height, screen.height));
  return { width, height, reach: Math.hypot(width, height) / 2 / SPLASH_UNIT };
}

/** Where the ground meets the grid's left and right edges, read from its path. */
function groundEdges(d: string): { left: number; right: number } {
  const left = /^M0 (\d+(?:\.\d+)?)/.exec(d);
  const right = new RegExp(`${LOGO_GRID} (\\d+(?:\\.\\d+)?)V${LOGO_GRID}H0Z$`).exec(d);
  if (!left || !right) throw new Error('The ground must run from x=0 to x=108 for the splash.');
  return { left: Number(left[1]), right: Number(right[1]) };
}

let shownThisRun = false;
/** Tests only: lets the next mount play again, as on a new run of the app. */
export function resetSplashOverlay(): void {
  shownThisRun = false;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const paths = (shapes: LogoShape[]) =>
  shapes.map((s) => <Path key={s.id} testID={`splash-${s.id}`} d={s.d} fill={s.color} />);

/**
 * The animated splash, over the whole app from the first render. Its first frame is what Android
 * drew as the native splash: light or dark as the activity's night mode was at the first render
 * (the app's Theme on Android 12+, which tells Android the app's own night mode; else the phone's),
 * kept for the whole splash; the logo's round window at the native size, centred on the window.
 * It is held until `ready` (the native splash is hidden). Then, on a plain
 * launch, about a second: the circle opens until the ground runs across the screen, the sprout
 * grows a little and blinks, and the overlay fades into the app. A tap skips it; it lets touches
 * through while fading. Nothing plays after a notification tap or a link, or when mounted again in
 * the same run (resume never remounts it). `brief` (the startup gate handed over to its error
 * screen): the reduced-motion path, a short hold and the crossfade. Hidden from screen readers.
 * `onDone` once it is gone.
 */
export function SplashOverlay({
  ready,
  brief = false,
  onDone,
}: {
  ready: boolean;
  brief?: boolean;
  onDone?: () => void;
}) {
  const [first] = useState(() => !shownThisRun);
  const [source, setSource] = useState<LaunchSource | null>(null);
  const [fading, setFading] = useState(false);
  const [done, setDone] = useState(!first);
  const ended = useRef(!first);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });
  const reduced = useMotion().reduced || brief;
  // Frozen at the first render: the app's night mode can be applied while the splash shows (the
  // first launch of a new build), and the overlay must not change palettes mid-splash.
  const live = useColorScheme();
  const [scheme] = useState<'light' | 'dark'>(live === 'dark' ? 'dark' : 'light');
  const stage = splashStage(useWindowDimensions(), Dimensions.get('screen'));

  const open = useSharedValue<number>(WINDOW_RADIUS);
  const grow = useSharedValue(0);
  const blink = useSharedValue(1);
  const opacity = useSharedValue(1);

  const finish = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    setDone(true);
    onDoneRef.current?.();
  }, []);

  useEffect(() => {
    if (!first) {
      onDoneRef.current?.();
      return;
    }
    shownThisRun = true;
    let alive = true;
    void launchSourceAtStart().then((s) => {
      if (!alive) return;
      if (s === 'plain') setSource(s);
      else finish();
    });
    return () => {
      alive = false;
    };
  }, [first, finish]);

  // A launch check that never answers must not keep the app covered.
  const stuck = ready && source === null;
  useEffect(() => {
    if (!stuck) return;
    const timer = setTimeout(finish, SPLASH_TIMING.total);
    return () => clearTimeout(timer);
  }, [stuck, finish]);

  const playing = ready && source === 'plain';
  const fadeAt = reduced ? SPLASH_TIMING.reducedFadeAt : SPLASH_TIMING.fadeAt;
  const fadeFor = reduced ? duration.reducedCrossfade : SPLASH_TIMING.fade;
  useEffect(() => {
    if (!playing || ended.current) return;
    const toFade = setTimeout(() => setFading(true), fadeAt);
    const toDone = setTimeout(finish, fadeAt + fadeFor);
    return () => {
      clearTimeout(toFade);
      clearTimeout(toDone);
    };
  }, [playing, fadeAt, fadeFor, finish]);

  const reach = stage.reach;
  useEffect(() => {
    if (!playing || ended.current) return;
    const t = SPLASH_TIMING;
    if (!reduced) {
      const smooth = Easing.inOut(Easing.cubic);
      const settle = Easing.out(Easing.cubic);
      open.set(withDelay(t.openAt, withTiming(reach, { duration: t.open, easing: smooth })));
      grow.set(withDelay(t.growAt, withTiming(1, { duration: t.grow, easing: settle })));
      blink.set(
        withDelay(
          t.blinkAt,
          withSequence(
            withTiming(SPROUT_BLINK.shut, { duration: t.blinkClose }),
            withTiming(1, { duration: t.blinkOpen }),
          ),
        ),
      );
    }
    opacity.set(withDelay(fadeAt, withTiming(0, { duration: fadeFor })));
  }, [playing, reduced, fadeAt, fadeFor, reach, open, grow, blink, opacity]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const growStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: 1 + (GROW.x - 1) * grow.value },
      { scaleY: 1 + (GROW.y - 1) * grow.value },
    ],
  }));
  const blinkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  // A ring in the background colour covers everything outside the window's radius.
  const ringProps = useAnimatedProps(() => ({ r: open.value + reach }));

  if (done) return null;

  const shapes = logoShapes(scheme);
  const bg = shapes.find((s) => s.id === 'background')!.color;
  const ground = shapes.find((s) => s.id === 'ground')!;
  const edges = groundEdges(ground.d);
  const sprout = shapes.filter((s) => s.layer === 'sprout');
  const eyes = shapes.filter((s) => s.layer === 'eyes');

  const k = SPLASH_UNIT;
  const halfW = stage.width / 2 / k;
  const halfH = stage.height / 2 / k;
  const left = CENTRE - halfW;
  const right = CENTRE + halfW;
  const bottom = CENTRE + halfH;
  const groundTop = stage.height / 2 + (GROUND_TOP - CENTRE) * k;
  const box = SPROUT_BOX.size * k;
  const spritePos = {
    left: stage.width / 2 + (SPROUT_BOX.x - CENTRE) * k,
    top: stage.height / 2 + (SPROUT_BOX.y - CENTRE) * k,
  };
  const spriteBox = `${SPROUT_BOX.x} ${SPROUT_BOX.y} ${SPROUT_BOX.size} ${SPROUT_BOX.size}`;
  const footOrigin = [(CENTRE - SPROUT_BOX.x) * k, (SPROUT_FOOT_Y - SPROUT_BOX.y) * k, 0];

  return (
    <Animated.View
      testID="splash-overlay"
      style={[StyleSheet.absoluteFill, styles.centre, { backgroundColor: bg }, fadeStyle]}
      pointerEvents={fading ? 'none' : 'auto'}
      onTouchStart={finish}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View testID="splash-stage" style={{ width: stage.width, height: stage.height }}>
        <Animated.View
          style={[
            styles.abs,
            spritePos,
            { width: box, height: box, transformOrigin: footOrigin },
            growStyle,
          ]}
        >
          {/* Drawn at the grown size and scaled down, so growing never blurs it. */}
          <CrispSvg size={box} scale={GROW.y}>
            {(drawn) => (
              <View style={{ width: drawn, height: drawn }}>
                <Svg testID="splash-sprout-layer" width={drawn} height={drawn} viewBox={spriteBox}>
                  {paths(sprout)}
                </Svg>
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      transformOrigin: [
                        drawn / 2,
                        ((SPROUT_EYE_Y - SPROUT_BOX.y) / SPROUT_BOX.size) * drawn,
                        0,
                      ],
                    },
                    blinkStyle,
                  ]}
                >
                  <Svg width={drawn} height={drawn} viewBox={spriteBox}>
                    {paths(eyes)}
                  </Svg>
                </Animated.View>
              </View>
            )}
          </CrispSvg>
        </Animated.View>
        <Svg
          testID="splash-ground-layer"
          style={[styles.abs, { left: 0, top: groundTop }]}
          width={stage.width}
          height={stage.height - groundTop}
          viewBox={`${left} ${GROUND_TOP} ${right - left} ${bottom - GROUND_TOP}`}
        >
          {paths([ground])}
          {/* The ground runs on past the grid to the screen's edges (overlapping by half a unit). */}
          <Rect
            testID="splash-ground-left"
            x={left}
            y={edges.left}
            width={0.5 - left}
            height={bottom - edges.left}
            fill={ground.color}
          />
          <Rect
            testID="splash-ground-right"
            x={LOGO_GRID - 0.5}
            y={edges.right}
            width={right - LOGO_GRID + 0.5}
            height={bottom - edges.right}
            fill={ground.color}
          />
          <Rect
            testID="splash-ground-below"
            x={0}
            y={LOGO_GRID - 0.5}
            width={LOGO_GRID}
            height={bottom - LOGO_GRID + 0.5}
            fill={ground.color}
          />
          <AnimatedCircle
            testID="splash-window"
            cx={CENTRE}
            cy={CENTRE}
            r={WINDOW_RADIUS + reach}
            fill="none"
            stroke={bg}
            strokeWidth={2 * reach}
            animatedProps={ringProps}
          />
        </Svg>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
});
