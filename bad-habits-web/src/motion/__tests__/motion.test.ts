// @vitest-environment happy-dom
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { build } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PENDING, startMotion } from '../index';

const source = readFileSync(join(__dirname, '../../../index.html'), 'utf8');
const body = source.slice(source.indexOf('<body>') + 6, source.lastIndexOf('<script'));

// Only transform and opacity: no layout, no paint-heavy properties.
const ALLOWED = new Set(['x', 'y', 'xPercent', 'yPercent', 'scale', 'rotation', 'opacity']);
// Tween settings that are not animated properties (callbacks, on…, are skipped too).
const SETTINGS = new Set([
  'duration',
  'ease',
  'delay',
  'immediateRender',
  'overwrite',
  'stagger',
  'data',
  'id',
  'lazy',
  'callbackScope',
  'parent',
  'paused',
  'reversed',
  'runBackwards',
  'startAt',
  'inherit',
  'scrollTrigger',
  'clearProps',
]);

let handle: { kill(): void } | null = null;

beforeEach(() => {
  // As the head script leaves it on a page that allows motion.
  document.documentElement.className = PENDING;
  document.body.innerHTML = body;
});

afterEach(() => {
  handle?.kill();
  handle = null;
  ScrollTrigger.getAll().forEach((t) => t.kill());
  vi.restoreAllMocks();
});

const REVEALED = ['.band-media', '.band-copy', '.card', '.step'];

/** happy-dom has no layout: puts everything below the hero far down the page. */
function layOutBelowTheFold() {
  const rect = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const real = rect.call(this);
    if (this.closest('#hero, header')) return real;
    return { ...real.toJSON(), top: 5000, bottom: 5400, y: 5000, height: 400 } as DOMRect;
  });
}

/** Every tween GSAP holds, nested in timelines or not. */
function allTweens(): gsap.core.Tween[] {
  return gsap.globalTimeline
    .getChildren(true, true, false)
    .filter((c): c is gsap.core.Tween => c instanceof gsap.core.Tween);
}

describe('startMotion', () => {
  it('does nothing with reduced motion', () => {
    handle = startMotion(document, { reduced: true });
    expect(handle).toBeNull();
    expect(document.documentElement.classList.contains('motion')).toBe(false);
    expect(document.documentElement.classList.contains(PENDING)).toBe(false);
    expect(ScrollTrigger.getAll()).toHaveLength(0);
    expect(document.querySelectorAll('main [style], header [style]')).toHaveLength(0);
  });

  it('releases the hold on the hero as the entrance starts', () => {
    handle = startMotion(document, { reduced: false });
    expect(document.documentElement.classList.contains(PENDING)).toBe(false);
    const h1 = document.querySelector<HTMLElement>('#hero h1')!;
    expect(h1.style.opacity).toBe('0');
  });

  it('leaves a hero that is already showing alone, and still runs the rest', () => {
    // The hold is gone: its fallback fired before the script arrived, or this is a restart.
    document.documentElement.classList.remove(PENDING);
    handle = startMotion(document, { reduced: false });
    const inHero = allTweens().filter((t) =>
      t.targets().some((el) => el instanceof Element && el.closest('#hero')),
    );
    expect(inHero.every((t) => !t.vars.opacity && !('rotation' in t.vars))).toBe(true);
    expect(document.querySelectorAll('#hero .hero-copy [style]')).toHaveLength(0);
    expect(ScrollTrigger.getAll().filter((t) => t.vars.scrub)).toHaveLength(1);
  });

  it('reveals each band, the cards and the steps once, from 80% down the viewport', () => {
    layOutBelowTheFold();
    handle = startMotion(document, { reduced: false });
    expect(handle).not.toBeNull();
    expect(document.documentElement.classList.contains('motion')).toBe(true);

    const vars = ScrollTrigger.getAll().map((t) => t.vars);
    const revealOf = (el: Element) => vars.find((v) => v.trigger === el);
    const reveals = [
      ...document.querySelectorAll('.band'),
      document.querySelector('.cards')!,
      document.querySelector('.steps')!,
    ];
    for (const el of reveals) {
      const v = revealOf(el);
      expect(v, el.className).toBeDefined();
      expect(v!.once, el.className).toBe(true);
      expect(v!.start, el.className).toBe('top 80%');
    }
    // Waiting below the fold: hidden by GSAP (inline), ready to rise in.
    for (const el of document.querySelectorAll<HTMLElement>(REVEALED.join(', '))) {
      expect(el.style.opacity, el.className).toBe('0');
    }
  });

  it('reveals at once what is already in view', () => {
    // No layout: every element sits at the top, inside the viewport, as on a reload mid-page.
    handle = startMotion(document, { reduced: false });
    const reveals = allTweens().filter((t) =>
      t.targets().some((el) => el instanceof Element && el.matches(REVEALED.join(', '))),
    );
    expect(reveals.length).toBeGreaterThan(0);
    for (const t of reveals) {
      expect(t.paused(), String(t.targets()[0])).toBe(false);
      t.progress(1);
    }
    for (const el of document.querySelectorAll<HTMLElement>(REVEALED.join(', '))) {
      expect(el.style.opacity, el.className).toBe('1');
    }
  });

  it('scrubs only the hero drift, and pins nothing', () => {
    handle = startMotion(document, { reduced: false });
    const triggers = ScrollTrigger.getAll();
    const scrubbed = triggers.filter((t) => t.vars.scrub);
    expect(scrubbed).toHaveLength(1);
    expect(scrubbed[0].vars.trigger).toBe(document.querySelector('#hero'));
    for (const t of triggers) expect(t.vars.pin).toBeFalsy();
  });

  it('drifts the side phones apart and down', () => {
    handle = startMotion(document, { reduced: false });
    const drift = ScrollTrigger.getAll().find((t) => t.vars.scrub)!;
    drift.animation!.progress(1);
    const left = document.querySelector('.phone[data-pos="left"]')!;
    const right = document.querySelector('.phone[data-pos="right"]')!;
    expect(gsap.getProperty(left, 'xPercent')).toBe(-6);
    expect(gsap.getProperty(right, 'xPercent')).toBe(6);
    expect(gsap.getProperty(left, 'yPercent')).toBe(4);
    expect(gsap.getProperty(right, 'yPercent')).toBe(4);
  });

  it('fans the side phones out from behind the centre, into their resting pose', () => {
    handle = startMotion(document, { reduced: false });
    const fan = allTweens().filter((t) =>
      t.targets().some((el) => (el as Element).matches?.('.phone[data-pos="left"]')),
    );
    const from = fan.find((t) => 'rotation' in t.vars)!;
    expect(from).toBeDefined();
    expect(from.vars.rotation).toBe(0);
    expect(from.duration()).toBeCloseTo(0.8, 1);
    expect(from.vars.ease).toBe('power3.out');
  });

  it('only fades the count with its meta line, and never touches the top bar links', () => {
    handle = startMotion(document, { reduced: false });
    const targets = allTweens()
      .flatMap((t) => t.targets())
      .filter((el): el is Element => el instanceof Element);
    expect(targets.length).toBeGreaterThan(8);
    for (const el of targets) {
      expect(el.closest('[data-download-count], .topbar'), el.className).toBeNull();
      expect(el.querySelector('.topbar a')).toBeNull();
      // The count can only be reached through its whole meta line, and that fade ends at opacity 1.
      if (el.querySelector('[data-download-count]'))
        expect(el.classList.contains('meta')).toBe(true);
    }
    const meta = document.querySelector('#hero .meta');
    const fade = allTweens().find((t) => t.targets().includes(meta as Element));
    expect(fade).toBeDefined();
    expect(fade!.vars.startAt ?? fade!.vars).toMatchObject({ opacity: 0 });
    expect(fade!.totalDuration()).toBeLessThanOrEqual(1.2);
  });

  it('animates only transform and opacity', () => {
    handle = startMotion(document, { reduced: false });
    const tweens = allTweens();
    expect(tweens.length).toBeGreaterThan(8);
    for (const tween of tweens) {
      const from = (tween.vars.startAt ?? {}) as Record<string, unknown>;
      for (const key of [...Object.keys(tween.vars), ...Object.keys(from)]) {
        if (SETTINGS.has(key) || /^on[A-Z]/.test(key)) continue;
        expect(ALLOWED.has(key), key).toBe(true);
      }
    }
  });

  it('puts the static page back exactly on kill', () => {
    handle = startMotion(document, { reduced: false });
    for (const t of allTweens()) t.progress(0.5);
    handle!.kill();
    handle = null;
    expect(document.documentElement.classList.contains('motion')).toBe(false);
    expect(document.querySelectorAll('main [style], header [style]')).toHaveLength(0);
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });
});

type HeadEnv = { matches: boolean; timers: Array<() => void>; classes: Set<string> };

/** Runs the head script against a fake page. */
function runHeadScript(code: string, matches: boolean): HeadEnv {
  const env: HeadEnv = { matches, timers: [], classes: new Set() };
  const root = {
    classList: {
      add: (c: string) => env.classes.add(c),
      remove: (c: string) => env.classes.delete(c),
    },
  };
  const matchMedia = () => ({ matches });
  new Function('window', 'document', 'matchMedia', 'setTimeout', code)(
    { matchMedia },
    { documentElement: root },
    matchMedia,
    (fn: () => void, ms: number) => {
      expect(ms).toBeLessThanOrEqual(3000);
      env.timers.push(fn);
    },
  );
  return env;
}

describe('the built page', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'bh-motion-'));
  afterAll(() => rmSync(outDir, { recursive: true, force: true }));
  let html = '';

  beforeAll(async () => {
    await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
    html = readFileSync(join(outDir, 'index.html'), 'utf8');
  }, 60_000);

  it('hides nothing without JavaScript', () => {
    expect(html).not.toMatch(/style="[^"]*opacity:\s*0/);
    expect(html).not.toMatch(/style="[^"]*visibility:\s*hidden/);
    expect(html).not.toMatch(/class="[^"]*\bmotion/);
  });

  it('holds the hero in the head only when motion is allowed, and lets it go on its own', () => {
    const head = html.slice(0, html.indexOf('</head>'));
    const scripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const code = scripts.find((c) => c.includes(PENDING));
    expect(code).toBeDefined();

    const allowed = runHeadScript(code!, true);
    expect([...allowed.classes]).toEqual([PENDING]);
    expect(allowed.timers).toHaveLength(1);
    allowed.timers[0]();
    expect(allowed.classes.size).toBe(0);

    const reduced = runHeadScript(code!, false);
    expect(reduced.classes.size).toBe(0);
    expect(reduced.timers).toHaveLength(0);
  });

  it('hides only the hero copy (the meta line with it) and the hero phones while held', () => {
    const css = readdirSync(join(outDir, 'assets'))
      .filter((f) => f.endsWith('.css'))
      .map((f) => readFileSync(join(outDir, 'assets', f), 'utf8'))
      .join('\n');
    const rules = [...css.matchAll(/([^{}]*\.motion-pending[^{}]*)\{([^}]*)\}/g)];
    expect(rules).toHaveLength(1);
    const [, selector, body] = rules[0];
    expect(selector).toContain('.hero-copy>*');
    expect(selector).not.toContain(':not(');
    expect(selector).toContain('.hero-phones .phone');
    expect(body.trim()).toBe('opacity:0');
  });
});
