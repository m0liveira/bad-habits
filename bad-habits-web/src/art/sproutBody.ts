import { SPROUT_SVG } from './sprout.ts';

/** The logo without its clay ground: the page draws the ground as a full-width front layer. */
export const SPROUT_BODY_SVG = SPROUT_SVG.replace(/<path id="sprout-ground"[^>]*\/>/, '');
