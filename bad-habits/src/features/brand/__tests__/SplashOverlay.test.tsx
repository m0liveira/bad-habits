import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Linking, processColor, StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { palettes } from '@/theme/tokens';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { forgetLaunchSource, launchSourceAtStart } from '../launchSource';
import { logoShapes, SPLASH_IMAGE_WIDTH, SPLASH_WINDOW } from '../logoShapes';
import {
  resetSplashOverlay,
  SPLASH_TIMING,
  SPLASH_UNIT,
  SplashOverlay,
  splashStage,
} from '../SplashOverlay';

let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => mockScheme,
}));
const mockMotion = { reduced: false, enter: 300, exit: 200, log: 220 };
jest.mock('@/ui/motion', () => ({ useMotion: () => mockMotion }));

const hidden = { includeHiddenElements: true };
const overlay = () => screen.queryByTestId('splash-overlay', hidden);
const byId = (id: string) => screen.getByTestId(id, hidden);
const lastResponse = Notifications.getLastNotificationResponse as jest.Mock;

async function renderOverlay(
  opts: { ready?: boolean; appScheme?: 'light' | 'dark'; url?: string | null } = {},
) {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(opts.url ?? null);
  const onDone = jest.fn();
  const view = await renderWithProviders(
    <SplashOverlay ready={opts.ready ?? true} onDone={onDone} />,
    { scheme: opts.appScheme },
  );
  // Let the launch check settle.
  await act(async () => undefined);
  const rerender = (ready: boolean) =>
    view.rerender(<SplashOverlay ready={ready} onDone={onDone} />);
  return { onDone, rerender };
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  resetSplashOverlay();
  forgetLaunchSource();
  mockScheme = 'light';
  mockMotion.reduced = false;
  lastResponse.mockReturnValue(null);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('splashStage', () => {
  it('covers the window and the whole screen, reaching every corner, at the native scale', () => {
    const stage = splashStage({ width: 412, height: 870 }, { width: 412, height: 915 });
    expect([stage.width, stage.height]).toEqual([412, 915]);
    expect(stage.reach * SPLASH_UNIT).toBeCloseTo(Math.hypot(412, 915) / 2);
    expect(SPLASH_UNIT).toBeCloseTo(SPLASH_IMAGE_WIDTH / SPLASH_WINDOW.size);
  });
});

describe('SplashOverlay', () => {
  it.each(['light', 'dark'] as const)(
    "starts on the native splash's picture with the phone in %s",
    async (scheme) => {
      mockScheme = scheme;
      await renderOverlay({ ready: false });
      const style = StyleSheet.flatten(overlay()!.props.style);
      expect(style.backgroundColor).toBe(palettes[scheme].bg);
      // Centred in the full window, like the native splash.
      expect(style).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 });
      expect(style).toMatchObject({ alignItems: 'center', justifyContent: 'center' });
      // 1 logo unit = 8/3 dp, the logo's centre (54, 54) in the middle of the stage.
      const stage = StyleSheet.flatten(byId('splash-stage').props.style);
      const svg = byId('splash-ground-layer').props;
      expect(svg.minX + svg.vbWidth / 2).toBeCloseTo(54);
      expect(svg.vbWidth * SPLASH_UNIT).toBeCloseTo(Number(svg.width));
      expect(svg.vbHeight * SPLASH_UNIT).toBeCloseTo(Number(svg.height));
      const groundTop = StyleSheet.flatten(svg.style).top as number;
      expect(groundTop + (54 - svg.minY) * SPLASH_UNIT).toBeCloseTo(stage.height / 2);
      const sprout = byId('splash-sprout-layer').props;
      expect([sprout.minX, sprout.minY, sprout.vbWidth, sprout.vbHeight]).toEqual([22, 22, 64, 64]);
      // The window: a circle of radius 36 units (SPLASH_IMAGE_WIDTH dp across) cut by a
      // background-coloured ring.
      const ring = byId('splash-window').props;
      expect([Number(ring.cx), Number(ring.cy)]).toEqual([54, 54]);
      expect(Number(ring.r) - Number(ring.strokeWidth) / 2).toBeCloseTo(SPLASH_WINDOW.size / 2);
      expect(ring.stroke.payload).toBe(processColor(palettes[scheme].bg));
      expect(byId('splash-ground').props.fill.payload).toBe(processColor(palettes[scheme].miss));
      const leaf = logoShapes(scheme).find((s) => s.id === 'leafLeft')!;
      expect(byId('splash-leafLeft').props.fill.payload).toBe(processColor(leaf.color));
    },
  );

  it("follows the activity's night mode, not the app's palette: a dark one starts dark", async () => {
    mockScheme = 'dark';
    await renderOverlay({ appScheme: 'light', ready: false });
    const style = StyleSheet.flatten(overlay()!.props.style);
    expect(style.backgroundColor).toBe(palettes.dark.bg);
  });

  it('keeps its first colours when the night mode changes mid-splash', async () => {
    mockScheme = 'light';
    const { rerender } = await renderOverlay({ ready: false });
    // The app's own night mode is applied while the splash shows (first launch of a new build).
    mockScheme = 'dark';
    await rerender(false);
    expect(StyleSheet.flatten(overlay()!.props.style).backgroundColor).toBe(palettes.light.bg);
    expect(byId('splash-window').props.stroke.payload).toBe(processColor(palettes.light.bg));
    expect(byId('splash-ground').props.fill.payload).toBe(processColor(palettes.light.miss));
  });

  it('extends the ground to every edge of the stage', async () => {
    await renderOverlay({ ready: false });
    const svg = byId('splash-ground-layer').props;
    const left = byId('splash-ground-left').props;
    const right = byId('splash-ground-right').props;
    const below = byId('splash-ground-below').props;
    expect(Number(left.x)).toBeLessThanOrEqual(svg.minX);
    expect(Number(right.x) + Number(right.width)).toBeGreaterThanOrEqual(svg.minX + svg.vbWidth);
    expect(Number(below.y) + Number(below.height)).toBeGreaterThanOrEqual(svg.minY + svg.vbHeight);
  });

  it('holds the first frame until the startup gate hands over', async () => {
    const { onDone, rerender } = await renderOverlay({ ready: false });
    await advance(SPLASH_TIMING.total * 3);
    expect(onDone).not.toHaveBeenCalled();
    expect(overlay()).toBeTruthy();
    await rerender(true);
    await advance(SPLASH_TIMING.total);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('plays, lets touches through while it fades, then calls onDone and goes', async () => {
    const { onDone } = await renderOverlay();
    expect(overlay()!.props.pointerEvents).toBe('auto');
    await advance(SPLASH_TIMING.fadeAt);
    expect(overlay()!.props.pointerEvents).toBe('none');
    await advance(SPLASH_TIMING.total - SPLASH_TIMING.fadeAt - 1);
    expect(onDone).not.toHaveBeenCalled();
    await advance(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(overlay()).toBeNull();
  });

  it('opens the circle, grows the sprout and blinks', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await renderOverlay();
    const targets = timing.mock.calls.map((c) => c[0]);
    expect(targets).toEqual(expect.arrayContaining([1, 0]));
    expect(targets.length).toBeGreaterThan(2);
  });

  it('skips at once on a tap', async () => {
    const { onDone } = await renderOverlay();
    await fireEvent(overlay()!, 'touchStart');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(overlay()).toBeNull();
    await advance(SPLASH_TIMING.total);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('with reduced motion holds, then only crossfades', async () => {
    mockMotion.reduced = true;
    const timing = jest.spyOn(Reanimated, 'withTiming');
    const { onDone } = await renderOverlay();
    // Only the overlay's opacity moves: no circle, growth or blink.
    expect(timing).toHaveBeenCalled();
    expect(new Set(timing.mock.calls.map((c) => c[0]))).toEqual(new Set([0]));
    await advance(SPLASH_TIMING.reducedTotal - 1);
    expect(onDone).not.toHaveBeenCalled();
    await advance(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(SPLASH_TIMING.reducedTotal).toBeLessThan(SPLASH_TIMING.total);
  });

  it('over a startup error, only holds briefly and crossfades', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming');
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(null);
    const onDone = jest.fn();
    await renderWithProviders(<SplashOverlay ready brief onDone={onDone} />);
    await act(async () => undefined);
    expect(timing).toHaveBeenCalled();
    expect(new Set(timing.mock.calls.map((c) => c[0]))).toEqual(new Set([0]));
    await advance(SPLASH_TIMING.reducedTotal - 1);
    expect(onDone).not.toHaveBeenCalled();
    await advance(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('holds longer than the native splash takes to fade above it', () => {
    expect(SPLASH_TIMING.handOver).toBe(300);
    expect(SPLASH_TIMING.nativeFade).toBe(200);
    expect(SPLASH_TIMING.openAt).toBe(SPLASH_TIMING.handOver);
  });

  it('is hidden from screen readers', async () => {
    await renderOverlay();
    expect(overlay()!.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(overlay()!.props.accessibilityElementsHidden).toBe(true);
  });

  it('plays nothing when a notification tap opened the app', async () => {
    lastResponse.mockReturnValue({ actionIdentifier: 'x', notification: {} });
    const { onDone } = await renderOverlay();
    expect(overlay()).toBeNull();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('plays nothing when a shared-habit link opened the app', async () => {
    const { onDone } = await renderOverlay({ url: 'badhabits://share?h=abc' });
    expect(overlay()).toBeNull();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('never stays when the launch link never answers', async () => {
    jest.spyOn(Linking, 'getInitialURL').mockReturnValue(new Promise(() => {}));
    const onDone = jest.fn();
    await renderWithProviders(<SplashOverlay ready onDone={onDone} />);
    await advance(SPLASH_TIMING.total);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(overlay()).toBeNull();
  });

  it('shares its launch check with the rest of the app', async () => {
    await renderOverlay({ url: 'badhabits://share?h=abc' });
    const asked = jest.mocked(Linking.getInitialURL).mock.calls.length;
    // A notification tapped once the app is open does not change how it was launched.
    lastResponse.mockReturnValue({ actionIdentifier: 'x', notification: {} });
    await expect(launchSourceAtStart()).resolves.toBe('link');
    expect(Linking.getInitialURL).toHaveBeenCalledTimes(asked);
  });

  it('plays once per run of the app, not when mounted again', async () => {
    const first = await renderOverlay();
    await advance(SPLASH_TIMING.total);
    expect(first.onDone).toHaveBeenCalledTimes(1);
    screen.unmount();
    const second = await renderOverlay();
    expect(overlay()).toBeNull();
    expect(second.onDone).toHaveBeenCalledTimes(1);
  });
});
