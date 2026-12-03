import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/*
 * Calm, once-only motion. The static page is the final state: every tween here is a `from`, so
 * the page animates into what the CSS already shows, and kill() (a context revert) returns to it.
 * Only transform and opacity move, all with one easing family.
 */

export interface MotionHandle {
  kill(): void;
}

/** Set by the inline script in index.html's head. */
export const PENDING = 'motion-pending';
const EASE = 'power3.out';
const REVEAL_START = 'top 80%';
const STAGGER = 0.06;
const RISE = 24;
const REVEAL_DURATION = 0.6;
const FAN_DURATION = 0.8;

/**
 * Starts the page's motion, or returns null when motion is reduced (then it only releases the head
 * script's hold on the hero).
 */
export function startMotion(root: Document, opts: { reduced: boolean }): MotionHandle | null {
  const html = root.documentElement;
  // The head script's hold on the hero. While it's on, nothing has shown the hero yet, so the
  // entrance can play; once gone (its fallback fired, or a restart) the hero stays as it is.
  const entrance = html.classList.contains(PENDING);
  if (opts.reduced) {
    html.classList.remove(PENDING);
    return null;
  }
  html.classList.add('motion');
  // Released before the tweens read their end states (opacity 1 from the CSS); nothing paints
  // in between, and the entrance sets its start states inline in this same task.
  html.classList.remove(PENDING);

  const ctx = gsap.context(() => {
    if (entrance) heroEntrance(root);
    heroDrift(root);
    root.querySelectorAll('.band').forEach(bandReveal);
    for (const [group, items] of [
      ['.cards', '.card'],
      ['.steps', '.step'],
    ]) {
      const el = root.querySelector(group);
      if (el) groupReveal(el, el.querySelectorAll(items));
    }
  });

  return {
    kill() {
      ctx.revert();
      html.classList.remove('motion');
    },
  };
}

/** The copy fades up, then the side phones fan out from behind the front one. */
function heroEntrance(root: Document): void {
  // The meta line fades with the rest; the count inside it only ever ends fully visible.
  const copy = root.querySelectorAll('.hero-copy > *');
  const center = root.querySelector<HTMLElement>('.hero-phones .phone[data-pos="center"]');
  const sides = root.querySelectorAll<HTMLElement>(
    '.hero-phones .phone[data-pos="left"], .hero-phones .phone[data-pos="right"]',
  );
  const tl = gsap.timeline({ defaults: { ease: EASE } });
  if (copy.length) tl.from(copy, { y: 16, opacity: 0, duration: 0.6, stagger: STAGGER }, 0);
  if (center) tl.from(center, { y: RISE, opacity: 0, duration: 0.7 }, 0.1);
  if (center && sides.length) {
    // Each side phone starts stacked behind the centre one, upright and a little lower.
    tl.from(
      sides,
      {
        x: (_i: number, el: HTMLElement) => middle(center) - middle(el),
        y: 16,
        rotation: 0,
        opacity: 0,
        duration: FAN_DURATION,
      },
      0.4,
    );
  }
}

/** Horizontal centre in layout coordinates, which transforms don't change. */
function middle(el: HTMLElement): number {
  return el.offsetLeft + el.offsetWidth / 2;
}

/** The only scrubbed motion: the side phones drift a little apart and down as the hero leaves. */
function heroDrift(root: Document): void {
  const hero = root.querySelector('#hero');
  const left = root.querySelector('.hero-phones .phone[data-pos="left"]');
  const right = root.querySelector('.hero-phones .phone[data-pos="right"]');
  if (!hero || !left || !right) return;
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
    })
    .to(left, { xPercent: -6, yPercent: 4 }, 0)
    .to(right, { xPercent: 6, yPercent: 4 }, 0);
}

/**
 * The screenshot rises and fades in, and the text follows. Two tweens rather than a timeline: a
 * timeline's trigger waits a tick to measure, and a once-trigger that fires then (a page loaded
 * mid-way down) kills itself while later triggers are still being set up, which ScrollTrigger
 * doesn't survive.
 */
function bandReveal(band: Element): void {
  const scrollTrigger = { trigger: band, start: REVEAL_START, once: true };
  const rise = { y: RISE, opacity: 0, duration: REVEAL_DURATION, ease: EASE, scrollTrigger };
  const media = band.querySelector('.band-media');
  const copy = band.querySelector('.band-copy');
  if (media) gsap.from(media, rise);
  if (copy) gsap.from(copy, { ...rise, delay: 0.12 });
}

/** Cards and steps: each item rises in, one after another. */
function groupReveal(group: Element, items: NodeListOf<Element>): void {
  if (!items.length) return;
  gsap.from(items, {
    y: RISE,
    opacity: 0,
    duration: REVEAL_DURATION,
    ease: EASE,
    stagger: STAGGER,
    scrollTrigger: { trigger: group, start: REVEAL_START, once: true },
  });
}
