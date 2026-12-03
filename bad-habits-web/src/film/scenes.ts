import { gsap } from 'gsap';

/** In-scene moves ease out; scrubbed parallax and progress stay linear. */
export const EASE = 'power2.out';
export const LINEAR = 'none';

/** Timeline lengths, in units of one viewport height of scroll. */
export const DUR = {
  sprout: 1.1,
  toStairs: 1.2,
  stairBeat: 0.75,
  stairsHold: 0.5,
  toPhones: 1.2,
  phones: 2.2,
  toDownload: 1,
};
export const STAIRS_DUR = DUR.stairBeat * 5 + DUR.stairsHold;
export const FILM_LENGTH =
  DUR.sprout + DUR.toStairs + STAIRS_DUR + DUR.toPhones + DUR.phones + DUR.toDownload;

/** The five-bar staircase inside finish.webp (640 × 1271), as fractions of the image. */
export const STAIRS_IN_FINISH = {
  left: 30 / 640,
  top: 515 / 1271,
  width: 582 / 640,
  height: 140 / 1271,
};

/** Parallax speeds of the phones by depth. */
export const DEPTH_SPEED = { near: 1, mid: 0.7, far: 0.45 } as const;
type Depth = keyof typeof DEPTH_SPEED;

export interface Cast {
  stage: HTMLElement;
  sprout: {
    scene: HTMLElement;
    copy: HTMLElement;
    art: HTMLElement;
    back: Element;
    mid: Element;
    ground: Element;
    body: HTMLElement;
    stem: Element;
    leaves: [Element, Element];
    eyes: [Element, Element];
  };
  stairs: {
    scene: HTMLElement;
    group: HTMLElement;
    bars: HTMLElement[];
    fills: HTMLElement[];
    dot: HTMLElement;
    ideas: HTMLElement[];
  };
  phones: {
    scene: HTMLElement;
    copy: HTMLElement;
    items: HTMLElement[];
    figures: HTMLElement[];
    captions: HTMLElement[];
    depths: Depth[];
    hero: number;
  };
  washes: [HTMLElement, HTMLElement];
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** An element's layout box inside `root`, ignoring transforms (so it can be read mid-film). */
function boxIn(el: HTMLElement, root: HTMLElement): Box {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

export interface Geometry {
  wide: boolean;
  /** Parallax unit of the opening shot. */
  drift: number;
  /** How far the sprout scene drops so the flattened ground becomes the stairs' baseline. */
  sceneDrop: number;
  sproutTo: { x: number; y: number };
  stemScale: { x: number; y: number };
  dot: { x: number; y: number }[];
  hero: { x: number; y: number; scale: number };
  stairsTo: { x: number; y: number; scaleX: number; scaleY: number };
  phoneDrift: number;
}

const GROUND_FLAT = 0.2;

export function measure(cast: Cast): Geometry {
  const { stage, sprout, stairs, phones } = cast;
  const W = stage.offsetWidth;
  const H = stage.offsetHeight;
  const wide = W >= 900;
  const drift = Math.min(56, H * 0.07);

  // Opening shot → staircase.
  const art = boxIn(sprout.art, stage);
  // The computed height ignores the flattening transform.
  const groundStyle = getComputedStyle(sprout.ground);
  const groundH = parseFloat(groundStyle.height) || 0;
  const groundBottom = art.y + art.h - (parseFloat(groundStyle.bottom) || 0);
  const bars = stairs.bars.map((bar) => boxIn(bar, stage));
  const group = boxIn(stairs.group, stage);
  const baseline = group.y + group.h;
  const flatTop = groundBottom - drift - groundH * GROUND_FLAT;
  const sceneDrop = baseline - flatTop;

  const body = boxIn(sprout.body, stage);
  const unit = body.w / 108;
  const stemX = body.x + 54 * unit;
  const stemBottom = body.y + 92 * unit;
  const first = bars[0];
  const sproutTo = { x: first.x + first.w / 2 - stemX, y: baseline - stemBottom - sceneDrop };
  const stemScale = { x: first.w / (6 * unit || 1), y: first.h / (31 * unit || 1) };

  const top = bars[4];
  const dot = bars.map((b) => ({ x: b.x + b.w / 2 - (top.x + top.w / 2), y: b.y - top.y }));

  // Staircase → the finish screenshot, held large in the middle of the stage.
  const item = phones.items[phones.hero];
  const li = boxIn(item, stage);
  const img = boxIn(item.querySelector('img') as HTMLElement, stage);
  const fitH = Math.min(H * (wide ? 0.8 : 0.74), W * 0.84 * (img.h / (img.w || 1)));
  const scale = img.h ? fitH / img.h : 1;
  const hero = {
    x: W / 2 - li.x - scale * (img.x - li.x + img.w / 2),
    y: H / 2 - li.y - scale * (img.y - li.y + img.h / 2),
    scale,
  };
  const shotX = li.x + hero.x + scale * (img.x - li.x);
  const shotY = li.y + hero.y + scale * (img.y - li.y);
  const target = {
    x: shotX + STAIRS_IN_FINISH.left * img.w * scale,
    y: shotY + STAIRS_IN_FINISH.top * img.h * scale,
    w: STAIRS_IN_FINISH.width * img.w * scale,
    h: STAIRS_IN_FINISH.height * img.h * scale,
  };
  const stairsTo = {
    x: target.x - group.x,
    y: target.y - group.y,
    scaleX: group.w ? target.w / group.w : 1,
    scaleY: group.h ? target.h / group.h : 1,
  };

  return {
    wide,
    drift,
    sceneDrop,
    sproutTo,
    stemScale,
    dot,
    hero,
    stairsTo,
    phoneDrift: H * (wide ? 1 : 1.6),
  };
}

type Geo = () => Geometry;

/** Starting poses that don't depend on the layout. */
export function setStage(cast: Cast): void {
  const { sprout, stairs, phones } = cast;
  gsap.set(sprout.leaves[0], { transformOrigin: '100% 100%', rotation: 28, scale: 0.55 });
  gsap.set(sprout.leaves[1], { transformOrigin: '0% 100%', rotation: -28, scale: 0.55 });
  gsap.set(sprout.eyes[0], { transformOrigin: '10px 15px', rotation: 28, scale: 0.55 });
  gsap.set(sprout.eyes[1], { transformOrigin: '-4px 15px', rotation: -28, scale: 0.55 });
  gsap.set(sprout.stem, { transformOrigin: '50% 100%' });
  gsap.set(sprout.ground, { transformOrigin: '50% 100%' });
  gsap.set(sprout.art, { transformOrigin: '50% 100%' });

  gsap.set(stairs.scene, { opacity: 0 });
  gsap.set(stairs.fills, { transformOrigin: '50% 100%', scaleY: 0 });
  gsap.set(stairs.dot, { opacity: 0 });
  gsap.set(stairs.ideas, { opacity: 0, y: 24 });
  gsap.set(stairs.group, { transformOrigin: '0 0' });

  gsap.set(phones.copy, { opacity: 0, y: 24 });
  gsap.set(phones.items, { opacity: 0 });
  gsap.set(phones.items[phones.hero], { transformOrigin: '0 0' });
  gsap.set(phones.captions[phones.hero], { opacity: 0 });
  gsap.set(cast.washes, { opacity: 0 });
}

/**
 * Starting poses that do depend on the layout. They live in the timeline at 0 and render
 * immediately, so a refresh (resize) re-measures them along with every later tween.
 */
export function setMeasuredPoses(tl: gsap.core.Timeline, cast: Cast, geo: Geo): void {
  const { stairs, phones } = cast;
  tl.set(
    stairs.dot,
    { x: () => geo().dot[0].x, y: () => geo().dot[0].y, immediateRender: true },
    0,
  );
  tl.set(
    phones.items[phones.hero],
    {
      x: () => geo().hero.x,
      y: () => geo().hero.y,
      scale: () => geo().hero.scale,
      immediateRender: true,
    },
    0,
  );
}

/** A: the leaves unfold, the hills drift at their depths, the camera pushes in. */
export function sproutScene(tl: gsap.core.Timeline, cast: Cast, geo: Geo): void {
  const { sprout } = cast;
  const d = DUR.sprout;
  tl.addLabel('sprout', 0);
  tl.to([...sprout.leaves, ...sprout.eyes], { rotation: 0, scale: 1, duration: d, ease: EASE }, 0);
  tl.to(sprout.back, { y: () => -0.3 * geo().drift, duration: d, ease: LINEAR }, 0);
  tl.to(sprout.mid, { y: () => -0.6 * geo().drift, duration: d, ease: LINEAR }, 0);
  tl.to([sprout.ground, sprout.body], { y: () => -geo().drift, duration: d, ease: LINEAR }, 0);
  tl.to(sprout.art, { scale: 1.05, duration: d, ease: LINEAR }, 0);
}

/** A → C: the camera drops to the ground, the ground flattens, the stem becomes stair 1. */
export function toStairs(tl: gsap.core.Timeline, cast: Cast, geo: Geo): void {
  const { sprout, stairs } = cast;
  const at = DUR.sprout;
  const d = DUR.toStairs;
  tl.addLabel('toStairs', at);
  tl.to(sprout.copy, { autoAlpha: 0, y: -32, duration: d * 0.45, ease: EASE }, at);
  tl.to(sprout.scene, { y: () => geo().sceneDrop, duration: d * 0.8, ease: EASE }, at);
  tl.to(sprout.art, { scale: 1, duration: d * 0.8, ease: EASE }, at);
  tl.to([sprout.back, sprout.mid], { opacity: 0, duration: d * 0.5, ease: EASE }, at + d * 0.2);
  tl.to(sprout.ground, { scaleY: GROUND_FLAT, duration: d * 0.8, ease: EASE }, at);
  tl.to(
    [...sprout.leaves, ...sprout.eyes],
    { opacity: 0, scale: 0.6, duration: d * 0.4, ease: EASE },
    at + d * 0.15,
  );
  tl.to(
    sprout.body,
    { x: () => geo().sproutTo.x, y: () => geo().sproutTo.y, duration: d * 0.8, ease: EASE },
    at,
  );
  tl.to(
    sprout.stem,
    {
      scaleX: () => geo().stemScale.x,
      scaleY: () => geo().stemScale.y,
      duration: d * 0.8,
      ease: EASE,
    },
    at,
  );
  // The staircase comes up behind the grown stem, then the opening shot leaves.
  tl.to(stairs.scene, { opacity: 1, duration: d * 0.3, ease: EASE }, at + d * 0.55);
  tl.to(stairs.fills[0], { scaleY: 1, duration: d * 0.3, ease: EASE }, at + d * 0.55);
  tl.to(sprout.stem, { opacity: 0, duration: d * 0.1, ease: EASE }, at + d * 0.7);
  tl.to(sprout.scene, { autoAlpha: 0, duration: d * 0.15, ease: EASE }, at + d * 0.85);
}

/** C: one bar per beat; its idea comes in and the last one leaves. The last bar pops once. */
export function stairsScene(tl: gsap.core.Timeline, cast: Cast, geo: Geo, pop: () => void): void {
  const { stairs } = cast;
  const start = DUR.sprout + DUR.toStairs;
  const beat = DUR.stairBeat;
  const move = beat * 0.6;
  tl.addLabel('stairs', start);
  stairs.bars.forEach((_, i) => {
    const at = start + i * beat;
    if (i === 0) {
      tl.to(stairs.dot, { opacity: 1, duration: move * 0.5, ease: EASE }, at);
    } else {
      tl.to(stairs.fills[i], { scaleY: 1, duration: move, ease: EASE }, at);
      tl.to(stairs.fills[i - 1], { opacity: 0, duration: move, ease: EASE }, at);
      tl.to(
        stairs.dot,
        { x: () => geo().dot[i].x, y: () => geo().dot[i].y, duration: move, ease: EASE },
        at,
      );
      tl.to(stairs.ideas[i - 1], { opacity: 0, y: -16, duration: move * 0.5, ease: EASE }, at);
    }
    tl.to(
      stairs.ideas[i],
      { opacity: 1, y: 0, duration: move * 0.6, ease: EASE },
      at + (i === 0 ? 0 : move * 0.4),
    );
  });
  tl.call(pop, [], start + 4 * beat + move);
}

/** C → B: the staircase shrinks onto the one in the finish screenshot, which fades in on top. */
export function toPhones(tl: gsap.core.Timeline, cast: Cast, geo: Geo): void {
  const { stairs, phones } = cast;
  const at = DUR.sprout + DUR.toStairs + STAIRS_DUR;
  const d = DUR.toPhones;
  tl.addLabel('toPhones', at);
  tl.to(stairs.ideas[4], { opacity: 0, y: -16, duration: d * 0.35, ease: EASE }, at);
  tl.to(
    stairs.group,
    {
      x: () => geo().stairsTo.x,
      y: () => geo().stairsTo.y,
      scaleX: () => geo().stairsTo.scaleX,
      scaleY: () => geo().stairsTo.scaleY,
      duration: d * 0.75,
      ease: EASE,
    },
    at,
  );
  tl.to(phones.items[phones.hero], { opacity: 1, duration: d * 0.3, ease: EASE }, at + d * 0.65);
}

/** B: the finish phone pulls back and the others float in at three depths. */
export function phonesScene(tl: gsap.core.Timeline, cast: Cast, geo: Geo): void {
  const { stairs, phones } = cast;
  const at = DUR.sprout + DUR.toStairs + STAIRS_DUR + DUR.toPhones;
  const d = DUR.phones;
  tl.addLabel('phones', at);
  tl.to(stairs.scene, { opacity: 0, duration: 0.05, ease: LINEAR }, at);
  tl.to(phones.copy, { opacity: 1, y: 0, duration: d * 0.25, ease: EASE }, at + d * 0.05);
  tl.to(phones.items[phones.hero], { x: 0, y: 0, scale: 1, duration: d * 0.4, ease: EASE }, at);
  tl.to(phones.captions[phones.hero], { opacity: 1, duration: d * 0.2, ease: EASE }, at + d * 0.3);
  let order = 0;
  phones.items.forEach((item, i) => {
    if (i === phones.hero) return;
    tl.to(item, { opacity: 1, duration: d * 0.2, ease: EASE }, at + d * (0.08 + order * 0.1));
    order += 1;
  });
  // Parallax runs on the figures, so it never fights the pull-back on the list items.
  phones.figures.forEach((figure, i) => {
    const speed = DEPTH_SPEED[phones.depths[i]];
    tl.to(
      figure,
      { y: () => -geo().phoneDrift * speed, duration: d + DUR.toDownload, ease: LINEAR },
      at,
    );
  });
}

/** B → the page: the recap's colour washes over the stage and settles into the paper. */
export function toDownload(tl: gsap.core.Timeline, cast: Cast): void {
  const at = DUR.sprout + DUR.toStairs + STAIRS_DUR + DUR.toPhones + DUR.phones;
  const d = DUR.toDownload;
  const [recap, paper] = cast.washes;
  tl.addLabel('toDownload', at);
  // #built rises over the paper in the last 35% (its -35vh margin in page.css).
  tl.to(recap, { opacity: 1, duration: d * 0.35, ease: EASE }, at);
  tl.to(paper, { opacity: 1, duration: d * 0.3, ease: EASE }, at + d * 0.35);
}
