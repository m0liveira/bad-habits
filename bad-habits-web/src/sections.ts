import { LINKS } from './config';
import { SPROUT_MARK_SVG } from './art/sproutBody';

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

/** The build already inlines the sprout; this only fills a holder that lacks it. */
export function insertSprout(root: ParentNode): void {
  root.querySelectorAll('[data-sprout]').forEach((holder) => {
    if (!holder.querySelector('svg')) holder.innerHTML = SPROUT_MARK_SVG;
  });
}

export function initSections(doc: Document = document): void {
  insertSprout(doc);
  if (import.meta.env.DEV) {
    for (const problem of checkLinks(doc)) console.warn(`[links] ${problem}`);
  }
}
