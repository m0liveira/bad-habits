import { LINKS, TEST_COUNT_TEXT } from './config';
import { SPROUT_BODY_SVG } from './art/sproutBody';

type LinkKey = keyof typeof LINKS;

/** Links that carry data-link but point somewhere other than config.ts says. */
export function checkLinks(root: ParentNode): string[] {
  const problems: string[] = [];
  root.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((a) => {
    const key = a.dataset.link as LinkKey;
    const expected = LINKS[key];
    if (a.getAttribute('href') !== expected) {
      problems.push(`${key}: ${a.getAttribute('href')} should be ${expected}`);
    }
  });
  return problems;
}

/** The build already inlines the sprout; this only covers a page that lacks it. */
export function insertSprout(root: ParentNode): void {
  if (root.querySelector('#sprout-stem')) return;
  const holder = root.querySelector('[data-sprout]');
  if (holder) holder.innerHTML = SPROUT_BODY_SVG;
}

export function fillTestCount(root: ParentNode): void {
  root.querySelectorAll('[data-test-count]').forEach((el) => {
    el.textContent = TEST_COUNT_TEXT;
  });
}

export function initSections(doc: Document = document): void {
  insertSprout(doc);
  fillTestCount(doc);
  if (import.meta.env.DEV) {
    for (const problem of checkLinks(doc)) console.warn(`[links] ${problem}`);
  }
}
