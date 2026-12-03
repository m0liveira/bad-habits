import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { addChapterFills, chapterMarks } from './chapters';
import {
  DUR,
  EASE,
  FILM_LENGTH,
  STAIRS_DUR,
  measure,
  phonesScene,
  setMeasuredPoses,
  setStage,
  sproutScene,
  stairsScene,
  toDownload,
  toPhones,
  toStairs,
  type Cast,
  type Geometry,
} from './scenes';

export interface FilmHandle {
  kill(): void;
}

const SCRUB = 0.6;

/** Attributes GSAP (and the film) may leave on an element; kill() restores them. */
const SAVED_ATTRS = ['style', 'transform', 'data-svg-origin', 'loading'] as const;

/** The stage and everything in it. */
function filmTargets(root: Document): Element[] {
  const stage = need<HTMLElement>(root, '#stage');
  return [stage, ...stage.querySelectorAll('*')];
}

function need<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`film: missing ${selector}`);
  return el;
}

function all<T extends Element>(root: ParentNode, selector: string): T[] {
  return [...root.querySelectorAll<T>(selector)];
}

/** Finds the actors, and adds the few elements the film needs (removed again on kill). */
function castFrom(doc: Document): { cast: Cast; added: HTMLElement[] } {
  const stage = need<HTMLElement>(doc, '#stage');
  const added: HTMLElement[] = [];
  const make = (parent: Element, className: string) => {
    const el = doc.createElement('span');
    el.className = className;
    el.setAttribute('aria-hidden', 'true');
    parent.append(el);
    added.push(el);
    return el;
  };

  const bars = all<HTMLElement>(stage, '.stairs .stair');
  const fills = bars.map((bar) => make(bar, 'stair-fill'));
  // The dot stays the last child of its bar, so it draws over the fill.
  const dot = need<HTMLElement>(stage, '.stair-dot');
  dot.parentElement?.append(dot);

  const items = all<HTMLElement>(stage, '.phone');
  const depths = items.map((item) => (item.dataset.depth ?? 'near') as Cast['phones']['depths'][0]);
  const hero = Math.max(
    0,
    items.findIndex((item) => item.querySelector('img')?.getAttribute('src')?.includes('finish')),
  );

  const washes: [HTMLElement, HTMLElement] = [
    make(stage, 'film-wash film-wash-recap'),
    make(stage, 'film-wash film-wash-paper'),
  ];

  const cast: Cast = {
    stage,
    sprout: {
      scene: need(stage, '#scene-sprout'),
      copy: need(stage, '#scene-sprout .scene-copy'),
      art: need(stage, '.sprout-art'),
      back: need(stage, '.hill-back'),
      mid: need(stage, '.hill-mid'),
      ground: need(stage, '#sprout-ground'),
      body: need(stage, '.sprout'),
      stem: need(stage, '#sprout-stem'),
      leaves: [need(stage, '#sprout-leafLeft'), need(stage, '#sprout-leafRight')],
      eyes: [need(stage, '#sprout-eyeLeft'), need(stage, '#sprout-eyeRight')],
    },
    stairs: {
      scene: need(stage, '#scene-stairs'),
      group: need(stage, '.stairs'),
      bars,
      fills,
      dot,
      ideas: all<HTMLElement>(stage, '.idea'),
    },
    phones: {
      scene: need(stage, '#scene-phones'),
      copy: need(stage, '#scene-phones .scene-copy'),
      items,
      figures: items.map((item) => need<HTMLElement>(item, 'figure')),
      captions: items.map((item) => need<HTMLElement>(item, 'figcaption')),
      depths,
      hero,
    },
    washes,
  };
  return { cast, added };
}

/**
 * The scroll film: one timeline, pinned on the stage and scrubbed by native scroll.
 * With reduced motion it does nothing, so the static page stays as it is.
 */
export function startFilm(root: Document, motion: { reduced: boolean }): FilmHandle | null {
  if (motion.reduced) return null;

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const html = root.documentElement;
  html.classList.add('film');

  // What the film writes on the page, so kill() can put the static page back exactly.
  const saved = filmTargets(root).map(
    (el) => [el, ...SAVED_ATTRS.map((a) => el.getAttribute(a))] as const,
  );

  const { cast, added } = castFrom(root);
  const chapterFills = addChapterFills(root);
  added.push(...chapterFills);

  // The phone shots stay lazy at first; they load once the film reaches the staircase,
  // well before the phones show (lazy loading can't see them inside the clipped stage).
  const images = cast.phones.items.flatMap((item) => [...item.querySelectorAll('img')]);
  const loadPhones = () => images.forEach((img) => (img.loading = 'eager'));

  let cached: Geometry | null = null;
  const geo = () => (cached ??= measure(cast));
  const forget = () => {
    cached = null;
  };
  ScrollTrigger.addEventListener('refreshInit', forget);

  const ctx = gsap.context(() => {
    setStage(cast);

    const tl = gsap.timeline({
      defaults: { ease: EASE },
      scrollTrigger: {
        trigger: cast.stage,
        pin: true,
        scrub: SCRUB,
        start: 'top top',
        end: `+=${Math.round(FILM_LENGTH * 100)}%`,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });

    // The last bar pops once, on a timer, the first time the scroll gets there.
    let popped = false;
    const pop = () => {
      if (popped) return;
      popped = true;
      ctx.add(() => {
        gsap.to(cast.stairs.bars[4], {
          scaleY: 1.06,
          transformOrigin: '50% 100%',
          duration: 0.2,
          ease: 'power2.out',
          yoyo: true,
          repeat: 1,
        });
      });
    };

    setMeasuredPoses(tl, cast, geo);
    sproutScene(tl, cast, geo);
    toStairs(tl, cast, geo);
    stairsScene(tl, cast, geo, pop);
    toPhones(tl, cast, geo);
    phonesScene(tl, cast, geo);
    toDownload(tl, cast);

    const stairsAt = DUR.sprout + DUR.toStairs;
    tl.call(loadPhones, [], stairsAt);
    const phonesAt = stairsAt + STAIRS_DUR + DUR.toPhones;
    chapterMarks(
      tl,
      need(root, '#chapters'),
      chapterFills,
      [
        [0, stairsAt],
        [stairsAt, phonesAt],
        [phonesAt, phonesAt + DUR.phones],
      ],
      phonesAt + DUR.phones,
    );
  });

  return {
    kill() {
      ScrollTrigger.removeEventListener('refreshInit', forget);
      ctx.revert();
      added.forEach((el) => el.remove());
      for (const [el, ...values] of saved) {
        SAVED_ATTRS.forEach((attr, i) => {
          const value = values[i];
          if (value === null) el.removeAttribute(attr);
          else el.setAttribute(attr, value);
        });
      }
      html.classList.remove('film');
    },
  };
}
