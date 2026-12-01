import { useCallback, useRef, type RefObject } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';
import { useMotion } from './motion';

/** What must stay in view: the bottom of the content, or one row of it. */
export type InViewTarget = { kind: 'end' } | { kind: 'row'; y: number; height: number };

export type ScrollMetrics = { viewport: number; content: number; offset: number };

export type ScrollPlan = { kind: 'end' } | { kind: 'to'; y: number };

const EPSILON = 1;

/**
 * Where to scroll so the target is visible, moving only as far as needed; null when it already
 * is (or nothing is focused, or the sheet has not been measured yet).
 */
export function scrollPlanFor(target: InViewTarget | null, m: ScrollMetrics): ScrollPlan | null {
  if (!target || m.viewport <= 0) return null;
  if (target.kind === 'end') {
    return m.offset >= m.content - m.viewport - EPSILON ? null : { kind: 'end' };
  }
  if (target.y < m.offset) return { kind: 'to', y: Math.max(0, target.y) };
  const bottom = target.y + target.height;
  if (bottom > m.offset + m.viewport) return { kind: 'to', y: bottom - m.viewport };
  return null;
}

/** Props to spread on the sheet's ScrollView. */
export type KeepInViewScrollProps = {
  ref: RefObject<ScrollViewInstance | null>;
  onLayout(e: LayoutChangeEvent): void;
  onContentSizeChange(width: number, height: number): void;
  onScroll(e: NativeSyntheticEvent<NativeScrollEvent>): void;
};

/**
 * Keeps the focused thing of a scrolling sheet in view while the viewport (keyboard, sheet cap)
 * or the content (a new row, an error line) changes. `focus` names it, `blur` releases it; a
 * blur that arrives after focus has moved elsewhere is ignored. No timers: it reacts to the
 * ScrollView's own layout and content-size events. Reduced motion scrolls without animation.
 */
export function useKeepInView() {
  const { reduced } = useMotion();
  const ref = useRef<ScrollViewInstance | null>(null);
  const metrics = useRef<ScrollMetrics>({ viewport: 0, content: 0, offset: 0 });
  const focused = useRef<{ key: string; target: InViewTarget } | null>(null);
  const rows = useRef(new Map<string, { y: number; height: number }>());

  const reveal = useCallback(() => {
    const plan = scrollPlanFor(focused.current?.target ?? null, metrics.current);
    if (!plan) return;
    const animated = !reduced;
    if (plan.kind === 'end') ref.current?.scrollToEnd({ animated });
    else ref.current?.scrollTo({ y: plan.y, animated });
  }, [reduced]);

  const reset = useCallback(() => {
    focused.current = null;
    metrics.current.offset = 0;
  }, []);

  const forgetRow = useCallback((key: string) => {
    rows.current.delete(key);
    if (focused.current?.key === key) focused.current = null;
  }, []);

  const rowTarget = (key: string): InViewTarget | null => {
    const r = rows.current.get(key);
    return r ? { kind: 'row', ...r } : null;
  };

  const scrollProps: KeepInViewScrollProps = {
    ref,
    onLayout: (e) => {
      metrics.current.viewport = e.nativeEvent.layout.height;
      reveal();
    },
    onContentSizeChange: (_w, h) => {
      metrics.current.content = h;
      // A focused row may have moved with the content.
      const f = focused.current;
      if (f && f.key !== 'end') {
        const t = rowTarget(f.key);
        if (t) f.target = t;
      }
      reveal();
    },
    onScroll: (e) => {
      metrics.current.offset = e.nativeEvent.contentOffset.y;
    },
  };

  return {
    scrollProps,
    /** The add field (or anything at the bottom) took focus. */
    focusEnd() {
      focused.current = { key: 'end', target: { kind: 'end' } };
      reveal();
    },
    /** A row took focus; `key` names the row given to `rowLayout`. */
    focusRow(key: string) {
      const target = rowTarget(key);
      focused.current = target ? { key, target } : null;
      reveal();
    },
    /** Forget the focus and the scroll position, for when the sheet closes. */
    reset,
    blur(key: string) {
      if (focused.current?.key === key) focused.current = null;
    },
    /** A row left the sheet: drop its position, and its focus if it had it. */
    forgetRow,
    /** onLayout for a direct child of the scroll content, so `y` is relative to the content. */
    rowLayout: (key: string) => (e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      rows.current.set(key, { y, height });
      if (focused.current?.key === key) {
        focused.current.target = { kind: 'row', y, height };
        reveal();
      }
    },
  };
}
