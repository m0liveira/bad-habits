import { defineConfig, type Plugin } from 'vite';
import { SPROUT_MARK_SVG } from './src/art/sproutBody.ts';

// Inlines the sprout at build time so the page shows it with JavaScript off.
function inlineSprout(): Plugin {
  return {
    name: 'inline-sprout',
    transformIndexHtml: (html) => html.replaceAll('<!--sprout-->', SPROUT_MARK_SVG),
  };
}

export default defineConfig({
  base: '/bad-habits/',
  plugins: [inlineSprout()],
});
