// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startMotion } from '../motion';
import { watchTopbar } from '../topbar';

let stop: (() => void) | null = null;

function scrollTo(y: number) {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  window.dispatchEvent(new Event('scroll'));
}

const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
const bar = () => document.querySelector('.topbar')!;

beforeEach(() => {
  document.body.innerHTML = '<header class="topbar"></header><main></main>';
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
});

afterEach(() => {
  stop?.();
  stop = null;
});

describe('watchTopbar', () => {
  it('marks the bar once the page has scrolled past 8 px, and clears it at the top', async () => {
    stop = watchTopbar(document);
    expect(bar().classList.contains('is-scrolled')).toBe(false);
    scrollTo(8);
    await frame();
    expect(bar().classList.contains('is-scrolled')).toBe(false);
    scrollTo(9);
    await frame();
    expect(bar().classList.contains('is-scrolled')).toBe(true);
    scrollTo(0);
    await frame();
    expect(bar().classList.contains('is-scrolled')).toBe(false);
  });

  it('applies the state at once on a page loaded mid-way down', () => {
    Object.defineProperty(window, 'scrollY', { value: 1200, configurable: true });
    stop = watchTopbar(document);
    expect(bar().classList.contains('is-scrolled')).toBe(true);
  });

  it('works when motion is reduced', async () => {
    expect(startMotion(document, { reduced: true })).toBeNull();
    stop = watchTopbar(document);
    scrollTo(400);
    await frame();
    expect(bar().classList.contains('is-scrolled')).toBe(true);
  });

  it('stops listening and clears the state', async () => {
    stop = watchTopbar(document);
    scrollTo(400);
    await frame();
    stop();
    stop = null;
    expect(bar().classList.contains('is-scrolled')).toBe(false);
    scrollTo(500);
    await frame();
    expect(bar().classList.contains('is-scrolled')).toBe(false);
  });
});
