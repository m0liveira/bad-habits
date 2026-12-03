// @vitest-environment happy-dom
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { build } from 'vite';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startMotion } from '../index';

const source = readFileSync(join(__dirname, '../../../index.html'), 'utf8');
const body = source.slice(source.indexOf('<body>') + 6, source.indexOf('<script'));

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
  document.documentElement.className = '';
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
    expect(ScrollTrigger.getAll()).toHaveLength(0);
    expect(document.querySelectorAll('main [style], header [style]')).toHaveLength(0);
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

  it('never hides the download count or the top bar links', () => {
    handle = startMotion(document, { reduced: false });
    const targets = allTweens()
      .flatMap((t) => t.targets())
      .filter((el): el is Element => el instanceof Element);
    expect(targets.length).toBeGreaterThan(8);
    for (const el of targets) {
      expect(el.closest('.meta, .topbar'), el.className).toBeNull();
      expect(el.querySelector('[data-download-count], .topbar a')).toBeNull();
    }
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

  it('toggles the top bar after the first scroll', () => {
    handle = startMotion(document, { reduced: false });
    const bar = ScrollTrigger.getAll().find((t) => t.vars.start === 8);
    expect(bar).toBeDefined();
    const topbar = document.querySelector('.topbar')!;
    bar!.vars.onToggle!({ isActive: true } as ScrollTrigger);
    expect(topbar.classList.contains('is-scrolled')).toBe(true);
    bar!.vars.onToggle!({ isActive: false } as ScrollTrigger);
    expect(topbar.classList.contains('is-scrolled')).toBe(false);
  });

  it('puts the static page back exactly on kill', () => {
    handle = startMotion(document, { reduced: false });
    for (const t of allTweens()) t.progress(0.5);
    document.querySelector('.topbar')!.classList.add('is-scrolled');
    handle!.kill();
    handle = null;
    expect(document.documentElement.classList.contains('motion')).toBe(false);
    expect(document.querySelector('.is-scrolled')).toBeNull();
    expect(document.querySelectorAll('main [style], header [style]')).toHaveLength(0);
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });
});

describe('without JavaScript', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'bh-motion-'));
  afterAll(() => rmSync(outDir, { recursive: true, force: true }));

  it('hides nothing in the built page', async () => {
    await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    expect(html).not.toMatch(/style="[^"]*opacity:\s*0/);
    expect(html).not.toMatch(/style="[^"]*visibility:\s*hidden/);
    expect(html).not.toMatch(/class="[^"]*\bmotion\b/);
  }, 60_000);
});
