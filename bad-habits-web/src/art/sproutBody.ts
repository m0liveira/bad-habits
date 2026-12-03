import { SPROUT_SVG } from './sprout.ts';

/**
 * The sprout as a small decorative mark: the logo without its clay ground, cropped to the plant,
 * with no ids (the page shows it more than once) and hidden from screen readers (the text next to
 * it names the app).
 */
export const SPROUT_MARK_SVG = SPROUT_SVG.replace(/<path id="sprout-ground"[^>]*\/>/, '')
  .replace(/ id="[^"]*"/g, '')
  .replace('viewBox="0 0 108 108"', 'viewBox="31 28 46 66"')
  .replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true" focusable="false"');
