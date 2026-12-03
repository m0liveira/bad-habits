// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSprout } from '../../sections';
import { startFilm } from '../index';

const html = readFileSync(join(__dirname, '../../../index.html'), 'utf8');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script'));

const ALLOWED = new Set([
  'x',
  'y',
  'xPercent',
  'yPercent',
  'scale',
  'scaleX',
  'scaleY',
  'rotation',
  'opacity',
  'autoAlpha', // opacity plus visibility: no layout
  'transformOrigin',
]);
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
  'yoyo',
  'repeat',
  'repeatDelay',
  'inherit',
  'keyframes',
]);

let handle: { kill(): void } | null = null;

beforeEach(() => {
  document.documentElement.className = '';
  document.body.innerHTML = body;
  insertSprout(document);
  // happy-dom has no SVGTransformList.consolidate, which GSAP reads for SVG transforms.
  const list = Object.getPrototypeOf(
    document.createElementNS('http://www.w3.org/2000/svg', 'g').transform.baseVal,
  ) as { consolidate?: () => unknown };
  list.consolidate ??= () => ({ matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } });
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  handle?.kill();
  handle = null;
  ScrollTrigger.getAll().forEach((t) => t.kill());
  vi.restoreAllMocks();
});

function theTimeline(): gsap.core.Timeline {
  const triggers = ScrollTrigger.getAll();
  expect(triggers).toHaveLength(1);
  return triggers[0].animation as gsap.core.Timeline;
}

describe('startFilm', () => {
  it('does nothing with reduced motion', () => {
    handle = startFilm(document, { reduced: true });
    expect(handle).toBeNull();
    expect(document.documentElement.classList.contains('film')).toBe(false);
    expect(ScrollTrigger.getAll()).toHaveLength(0);
  });

  it('pins the stage with one scrubbed timeline', () => {
    const config = vi.spyOn(ScrollTrigger, 'config');
    handle = startFilm(document, { reduced: false });
    expect(handle).not.toBeNull();
    expect(document.documentElement.classList.contains('film')).toBe(true);
    expect(config).toHaveBeenCalledWith(expect.objectContaining({ ignoreMobileResize: true }));
    const triggers = ScrollTrigger.getAll();
    expect(triggers).toHaveLength(1);
    expect(triggers[0].pin).toBe(document.querySelector('#stage'));
    expect(triggers[0].vars.scrub).toBe(0.6);
  });

  it('plays the scenes in order', () => {
    handle = startFilm(document, { reduced: false });
    const labels = Object.entries(theTimeline().labels)
      .sort((a, b) => a[1] - b[1])
      .map(([name]) => name);
    expect(labels).toEqual(['sprout', 'toStairs', 'stairs', 'toPhones', 'phones', 'toDownload']);
    const times = Object.values(theTimeline().labels);
    expect(new Set(times).size).toBe(times.length);
  });

  it('kills cleanly', () => {
    handle = startFilm(document, { reduced: false });
    handle!.kill();
    handle = null;
    expect(document.documentElement.classList.contains('film')).toBe(false);
    expect(ScrollTrigger.getAll()).toHaveLength(0);
    expect(document.querySelector('.film-wash, .stair-fill, .chapter-fill')).toBeNull();
  });

  it('puts the static page back exactly on kill', () => {
    const loading = [...document.querySelectorAll('.phone img')].map((img) =>
      img.getAttribute('loading'),
    );
    handle = startFilm(document, { reduced: false });
    // Play it through, so the pop and every tween have written their styles.
    theTimeline().progress(1);
    handle!.kill();
    handle = null;
    const stage = document.querySelector('#stage')!;
    for (const el of [stage, ...stage.querySelectorAll('*')]) {
      for (const attr of ['style', 'transform', 'data-svg-origin']) {
        expect(el.hasAttribute(attr), `${el.tagName}#${el.id}.${el.className} ${attr}`).toBe(false);
      }
    }
    expect(
      [...document.querySelectorAll('.phone img')].map((img) => img.getAttribute('loading')),
    ).toEqual(loading);
  });

  it('keeps the phone shots lazy until the film reaches the staircase', () => {
    handle = startFilm(document, { reduced: false });
    const imgs = [...document.querySelectorAll('.phone img')];
    expect(imgs.every((img) => img.getAttribute('loading') === 'lazy')).toBe(true);
    const tl = theTimeline();
    tl.progress(tl.labels.stairs / tl.duration() + 0.01);
    expect(imgs.every((img) => img.getAttribute('loading') === 'eager')).toBe(true);
  });

  it('re-measures the starting poses when the layout changes', () => {
    handle = startFilm(document, { reduced: false });
    const stage = document.querySelector<HTMLElement>('#stage')!;
    const hero = [...document.querySelectorAll('.phone')].find((li) =>
      li.querySelector('img[src*="finish"]'),
    )!;
    const before = Number(gsap.getProperty(hero, 'x'));
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this === stage ? 1000 : (width.get!.call(this) as number);
    });
    ScrollTrigger.refresh();
    // The hero phone is centred on the stage, so its start x follows the stage's width.
    expect(Number(gsap.getProperty(hero, 'x'))).toBeCloseTo(before + 500, 0);
  });

  it('hides the hero buttons from clicks and focus once they have faded out', () => {
    handle = startFilm(document, { reduced: false });
    const copy = document.querySelector<HTMLElement>('#scene-sprout .scene-copy')!;
    const tl = theTimeline();
    tl.progress(tl.labels.stairs / tl.duration());
    expect(getComputedStyle(copy).visibility).toBe('hidden');
    tl.progress(0);
    expect(getComputedStyle(copy).visibility).not.toBe('hidden');
    tl.progress(1);
    handle!.kill();
    handle = null;
    expect(copy.style.visibility).toBe('');
  });

  it('animates only transform and opacity', () => {
    handle = startFilm(document, { reduced: false });
    const tweens = theTimeline()
      .getChildren(true, true, false)
      .filter((c): c is gsap.core.Tween => c instanceof gsap.core.Tween);
    expect(tweens.length).toBeGreaterThan(20);
    for (const tween of tweens) {
      const from = (tween.vars.startAt ?? {}) as Record<string, unknown>;
      for (const key of [...Object.keys(tween.vars), ...Object.keys(from)]) {
        if (SETTINGS.has(key) || /^on[A-Z]/.test(key)) continue;
        expect(ALLOWED.has(key), key).toBe(true);
      }
    }
  });
});
