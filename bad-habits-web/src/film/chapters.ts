import { gsap } from 'gsap';
import { LINEAR } from './scenes';

/** Adds a fill to each chapter mark; the caller removes them when the film stops. */
export function addChapterFills(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('#chapters .chapter')].map((chapter) => {
    const fill = chapter.ownerDocument.createElement('span');
    fill.className = 'chapter-fill';
    chapter.append(fill);
    return fill;
  });
}

/** Each mark fills with the timeline's progress through its scene, then the marks leave. */
export function chapterMarks(
  tl: gsap.core.Timeline,
  marks: HTMLElement,
  fills: HTMLElement[],
  spans: [number, number][],
  fadeAt: number,
): void {
  gsap.set(fills, { transformOrigin: '0% 50%', scaleX: 0 });
  fills.forEach((fill, i) => {
    const span = spans[i];
    if (!span) return;
    tl.to(fill, { scaleX: 1, duration: span[1] - span[0], ease: LINEAR }, span[0]);
  });
  tl.to(marks, { opacity: 0, duration: 0.3, ease: LINEAR }, fadeAt);
}
