# Landing page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A one-page site in `bad-habits-web/` that shows Bad Habits as one scroll-scrubbed "film" (sprout → staircase → phones), with an APK download and a GitHub link, deployable to GitHub Pages.

**Architecture:** Vite + TypeScript, no UI framework. `index.html` holds the complete static page (works with JS off and under reduced motion). Build-time scripts turn the app's design files (`../design-system/bad-habits/tokens.json`, `logo/logo.json`) into CSS variables, the sprout SVG, the favicon and the OG image, and turn `../docs/screenshots/*.png` into cropped WebP. At runtime one GSAP ScrollTrigger master timeline on a pinned stage plays the three scenes and their handoffs.

**Tech Stack:** Vite, TypeScript (strict), GSAP + ScrollTrigger, Vitest + happy-dom, ESLint (typescript-eslint), Prettier, `@fontsource/lora`, `sharp` and `@resvg/resvg-js` (devDependencies, build scripts only), `tsx` to run scripts.

**Spec:** `docs/superpowers/specs/2026-12-03-landing-page-design.md`

All site paths are under `bad-habits-web/`; run npm/npx commands there.

## Global Constraints

- Own `package.json` and lockfile in `bad-habits-web/`; nothing added to `bad-habits/package.json`. The app's CI job is unchanged.
- Vite `base` is `/bad-habits/`. `SITE_URL` = `https://m0liveira.github.io/bad-habits/`.
- Links (one config module): download `https://github.com/m0liveira/bad-habits/releases/latest/download/bad-habits.apk`, releases `https://github.com/m0liveira/bad-habits/releases/latest`, repo `https://github.com/m0liveira/bad-habits`.
- Colours, type, spacing, radius come only from `tokens.json` (generated CSS variables); light/dark via `prefers-color-scheme`. Lora 400/400 italic/500/600 self-hosted via `@fontsource/lora`, `font-display: swap`; system sans for small text. No third-party requests at runtime (no Google Fonts, no GitHub API, no analytics, no cookies).
- Motion: only `transform` and `opacity`; one master timeline scrubbed by native scroll (`scrub: 0.6` everywhere, one easing family); no smooth-scroll library; the only timer animation is the staircase's single pop (`scaleY` 1 → 1.06 → 1 from the bottom). `prefers-reduced-motion: reduce` → no ScrollTrigger, no pin, everything in its final state. JS off → the complete static page.
- Screenshots are only the author's mockup-data shots from `docs/screenshots/`; status bar and home indicator cropped away; WebP at 1× and 2×; explicit width/height; `loading="lazy"` below the fold.
- Copy in the app's voice (kind, plain, never shaming), English only. "Android only for now". Test count text "2,600+ tests".
- Lighthouse mobile ≥ 90 for Performance, Accessibility, Best Practices, SEO. WCAG AA text contrast (token pairs already pass).
- Prettier: `singleQuote`, `semi`, `trailingComma: all`, `printWidth: 100` (same as the app). LF line endings.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.

## Review Focus

1. **Asset URLs on Pages:** every built asset, image, font and favicon URL is under `/bad-habits/`, so nothing 404s on the project site. Pinned in Task 1 (build output test).
2. **Reduced motion and JS off:** all sections, texts and screenshots visible and in final state; no pinned blank stage. Pinned in Task 3 (static DOM test) and Task 4 (reduced-motion test).
3. **Narrow phones (360 px wide) and the mobile address bar:** the pinned stage doesn't jump or cut text; `ScrollTrigger.config({ ignoreMobileResize: true })`. Pinned in Task 4 (config test) and the phone checklist.
4. **Dark mode:** colours switch with the system, and dark screenshots appear where light ones would clash. Pinned in Task 1 (dark variables generated) and the checklist.
5. **The download keeps working after a new release:** the link uses `releases/latest/download/bad-habits.apk`; the app README release steps say to keep that asset name. Pinned in Task 1 (config test) and Task 5 (README line).

---

### Task 1: Scaffold, design tokens, links config, CI job

**Files:**
- Create: `bad-habits-web/package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `.prettierrc`, `.gitignore` (`node_modules`, `dist`), `src/config.ts`, `scripts/tokensToCss.ts`, `src/styles/tokens.css` (generated, committed), `index.html` (minimal shell), `src/main.ts` (empty entry)
- Test: `src/__tests__/config.test.ts`, `scripts/__tests__/tokensToCss.test.ts`, `scripts/__tests__/build.test.ts`
- Modify: `.github/workflows/ci.yml` (new `web` job)

**Interfaces:**
- Produces: `src/config.ts` exports `LINKS = { download, releases, repo }`, `SITE_URL`, `TEST_COUNT_TEXT = '2,600+'`.
- Produces: `tokensToCss(tokens: Tokens): string` (pure) and the CLI `npm run tokens` that writes `src/styles/tokens.css`. Variables: `--color-<name>` for every `color.light` key inside `:root`, the `color.dark` values inside `@media (prefers-color-scheme: dark) { :root { … } }`; `--space-<key>`, `--radius-<key>`, `--recap-<n>` for `recapColor.cards`, `--ease-out` from `easing.out`, and per typography role `--type-<role>-size`, `--type-<role>-line`, `--type-<role>-weight`.
- npm scripts: `dev`, `build` (`npm run tokens && npm run assets && tsc --noEmit && vite build`; `assets` arrives in Task 2, so until then `build` omits it), `preview`, `typecheck`, `lint`, `format`, `format:check`, `test` (`vitest run`), `tokens`.

- [ ] **Step 1: Write the failing tests**
  - `config.test.ts`: `LINKS.download === 'https://github.com/m0liveira/bad-habits/releases/latest/download/bad-habits.apk'`; `LINKS.repo` and `LINKS.releases` as in Global Constraints; `SITE_URL.endsWith('/bad-habits/')`.
  - `tokensToCss.test.ts` (on the real `../design-system/bad-habits/tokens.json`): output contains `--color-bg: #F6F1E7;` in `:root` and `--color-bg: #191815;` inside the `prefers-color-scheme: dark` block; `--color-primary: #3F6B4C;`; `--space-xl: 20px;`; `--radius-md: 14px;`; `--type-display-size: 30px;`; `--ease-out: cubic-bezier(0.23, 1, 0.32, 1);`; and `readFileSync('src/styles/tokens.css')` equals `tokensToCss(tokens)` (the committed file is fresh).
  - `build.test.ts`: runs Vite's `build()` API with `outDir` in a temp dir and asserts every `src=`/`href=` to a local asset in `index.html` starts with `/bad-habits/`.
- [ ] **Step 2:** `npx vitest run` → FAIL (modules missing).
- [ ] **Step 3: Implement** the scaffold, `config.ts`, `tokensToCss.ts` (read raw `$value`s; px units for numbers in px tokens as stored), generate `tokens.css`. `tsconfig` strict, `"types": ["vite/client"]`. ESLint flat config with typescript-eslint recommended.
- [ ] **Step 4: CI job** `web` in `ci.yml`: `working-directory: bad-habits-web`, Node 22, `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`. Checkout is the whole repo (default).
- [ ] **Step 5:** `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` → all green.
- [ ] **Step 6: Commit** `feat(web): scaffold the landing page with the app's tokens`.

### Task 2: Build-time art: screenshots, sprout, favicon, OG image

**Files:**
- Create: `scripts/screens.ts`, `scripts/logoArt.ts`, `scripts/assets.ts` (runs both), `public/screens/*.webp`, `public/favicon.svg`, `public/og.png`, `src/art/sprout.ts` (generated, committed)
- Test: `scripts/__tests__/screens.test.ts`, `scripts/__tests__/logoArt.test.ts`

**Interfaces:**
- Produces: `cropBox(width: number, height: number): { left: number; top: number; width: number; height: number }`, pure: for the 1280 × 2856 source it removes the status bar (top 7%) and the home indicator (bottom 4%), rounded to whole pixels, keeping the full width. `SCREENS = ['today-light', 'today-dark', 'detail', 'detail-dark', 'level-up', 'finish', 'recap-1', 'recap-4']` (source `../docs/screenshots/<name>.png`). Output `public/screens/<name>.webp` (width 640) and `<name>@2x.webp` (width 1280), quality 82.
- Produces: `src/screens.ts` (generated by the same script) exporting `SCREEN_SIZE = { width, height }` at 1× so the HTML/TS can set explicit dimensions.
- Produces: `sproutSvg(logo: Logo, opts: { ids: boolean }): string`: the logo's `stem`, `leafLeft`, `leafRight`, `eyeLeft`, `eyeRight`, `ground` paths (no `background` square), fills as CSS variables `var(--color-<token>)`, each path with `id="sprout-<shapeId>"` when `opts.ids`. Written to `src/art/sprout.ts` as `export const SPROUT_SVG`.
- Produces: `favicon.svg` (logo with background, literal light hex) and `og.png` 1200 × 630: paper `bg` background, the logo centred at 420 px tall, rendered with `@resvg/resvg-js`.
- `npm run assets` runs both; `npm run build` now includes it. When `../docs/screenshots/` is missing (CI), `screens.ts` keeps the committed WebP files and exits 0 with a note.

- [ ] **Step 1: Failing tests:** `cropBox(1280, 2856)` → `{ left: 0, top: 200, width: 1280, height: 2542 }`; `sproutSvg(logo, { ids: true })` contains `id="sprout-leafLeft"`, `fill="var(--color-primary)"`, and no `M0 0H108V108H0Z`; `SCREENS` has 8 names each with a `docs/screenshots` file when that folder exists (skip otherwise).
- [ ] **Step 2:** `npx vitest run scripts` → FAIL.
- [ ] **Step 3: Implement** with `sharp` (extract → resize → webp) and `@resvg/resvg-js`; run `npm run assets`; commit the outputs.
- [ ] **Step 4:** `npm test && npm run build` → PASS; open one WebP to check no status bar remains (time and icons gone).
- [ ] **Step 5: Commit** `feat(web): screenshots, sprout, favicon and share image from the app's files`.

### Task 3: The static page (complete without JS)

**Files:**
- Modify: `index.html`, `src/main.ts`
- Create: `src/styles/base.css`, `src/styles/page.css`, `src/sections.ts` (inserts `SPROUT_SVG`, fills link hrefs and the test count from `config.ts`)
- Test: `src/__tests__/page.test.ts` (happy-dom on the built `index.html` plus `sections.ts`)

**Interfaces:**
- Consumes: `LINKS`, `SITE_URL`, `TEST_COUNT_TEXT`, `SPROUT_SVG`, `SCREEN_SIZE`.
- Produces the DOM contract Task 4 animates: `#stage` (the film's container) holding `#scene-sprout` (with `#sprout-*` paths, `.hill-back`, `.hill-mid`), `#scene-stairs` (`.stair[data-step="1..5"]`, `.stair-dot`, `.idea[data-step="1..5"]`), `#scene-phones` (`.phone[data-depth="near|mid|far"]` each with an `<img>`), `#chapters` (3 `.chapter` marks, `aria-hidden="true"`); after the stage: `#built` (portfolio list) and `#download` (APK button, releases link, install steps, "Android only for now", GitHub, MIT). Static default = final state of every scene, stacked vertically.
- Links in the static HTML (not only set by JS) so they work with JS off; `sections.ts` only checks them against `config.ts` in dev and inserts the SVG. The SVG is also inlined at build time (Vite `transformIndexHtml` plugin in `vite.config.ts`) so JS-off still shows the sprout.

- [ ] **Step 1: Failing test** `page.test.ts`:
  - one `h1`; section headings in order: hero, the five ideas (exact titles: "Start small", "Never miss twice", "Keep your why in view", "Level up when you're ready", "Yours, offline"), screens, "Built with care", download.
  - every `a[href]` to the APK equals `LINKS.download` and has `download` text "Download for Android"; a link to `LINKS.repo` with text "View on GitHub" in the hero and the footer.
  - every `img` has non-empty `alt`, `width`, `height`; images after the first screen have `loading="lazy"`.
  - `meta[property="og:image"]` content is `${SITE_URL}og.png`; `link[rel="canonical"]` is `SITE_URL`; `meta[name="description"]` non-empty.
  - `#sprout-leafLeft` exists in the HTML without running scripts.
- [ ] **Step 2:** `npx vitest run src/__tests__/page.test.ts` → FAIL.
- [ ] **Step 3: Implement** markup, copy (spec Goals 1–3), styles from token variables (paper background, Lora titles, MASTER sizes, 8/14 radii, hairline borders, no shadows in dark), phone frames sized from `SCREEN_SIZE`, `<picture>`/`srcset` 1×/2×, dark screenshots shown via `<source media="(prefers-color-scheme: dark)">` where a dark variant exists. Responsive from 360 px.
- [ ] **Step 4:** `npm test && npm run build` → PASS; `npm run preview` and look at it with JS disabled.
- [ ] **Step 5: Commit** `feat(web): the static landing page`.

### Task 4: The film (one scroll-scrubbed timeline)

**Files:**
- Create: `src/film/index.ts` (`startFilm`), `src/film/scenes.ts` (one function per scene and handoff), `src/film/chapters.ts`
- Modify: `src/main.ts`, `src/styles/page.css` (`.film` layout: the stage pinned, scenes absolutely layered)
- Test: `src/film/__tests__/film.test.ts`

**Interfaces:**
- `startFilm(root: Document, motion: { reduced: boolean }): { kill(): void } | null`. Returns `null` and touches nothing when `reduced`. Otherwise: registers ScrollTrigger, calls `ScrollTrigger.config({ ignoreMobileResize: true })`, adds class `film` to `<html>`, builds one `gsap.timeline({ scrollTrigger: { trigger: '#stage', pin: true, scrub: 0.6, start: 'top top', end: '+=<n>%' } })` and returns a handle that kills it and removes `film`.
- `main.ts` reads `matchMedia('(prefers-reduced-motion: reduce)')`, calls `startFilm`, and on a change of that media query kills and restarts (or not).
- Timeline order (labels `sprout`, `toStairs`, `stairs`, `toPhones`, `phones`, `toDownload`), as in the spec:
  - **sprout:** leaves rotate and scale open from the stem top (transform-origin 54 62 in the SVG's units); `.hill-back` / `.hill-mid` / ground translate at 0.3 / 0.6 / 1× speed; slight stage scale-up (push-in).
  - **toStairs:** stage translates down toward the ground; ground flattens (scaleY → 0.2) into the baseline; stem scales up into stair 1.
  - **stairs:** stairs fill one per step (`scaleY` 0 → 1 from the bottom, dot moves to the reached stair), the matching `.idea` fades/slides in and the previous fades out; at the end of stair 5, the pop (`scaleY` 1 → 1.06 → 1) runs once as a timed tween triggered by a callback, never scrubbed back.
  - **toPhones:** the staircase group scales and translates into the near phone's screen rectangle while `finish` screenshot fades in on top, so the drawn stairs land on the stairs in the image.
  - **phones:** near/mid/far phones move at 1 / 0.7 / 0.45 speed with captions; sources Today, Detail, Level up, recap.
  - **toDownload:** a recap-coloured layer fades over the stage, then to `--color-bg`; unpin into `#built`.
  - Chapter marks fill with the timeline progress per scene (`scaleX` of each `.chapter` fill).
  - One ease (`'power2.out'` for in-scene moves, `'none'` for scrubbed parallax).

- [ ] **Step 1: Failing tests** (`gsap` is real; ScrollTrigger works in happy-dom for structure checks):
  - `startFilm(document, { reduced: true })` → `null`, `<html>` has no `film` class, `ScrollTrigger.getAll().length === 0`.
  - `startFilm(document, { reduced: false })` → handle; `<html>.classList.contains('film')`; exactly one ScrollTrigger with `pin` on `#stage`; the timeline has the six labels in order; `ScrollTrigger.config` was called with `ignoreMobileResize: true` (spy).
  - `handle.kill()` removes `film` and leaves no ScrollTrigger.
  - Every tweened property across the timeline's children is one of `x, y, xPercent, yPercent, scale, scaleX, scaleY, rotation, opacity, transformOrigin` (walk `timeline.getChildren(true)` and check `vars`).
- [ ] **Step 2:** `npx vitest run src/film` → FAIL.
- [ ] **Step 3: Implement.** Tune scroll lengths so each scene feels unhurried on desktop and a 360 × 780 phone (roughly 100–150 vh per scene).
- [ ] **Step 4:** `npm test && npm run build && npm run preview`: scroll through on desktop; toggle reduced motion in the OS/DevTools and reload.
- [ ] **Step 5: Commit** `feat(web): the scroll film`.

### Task 5: Pages workflow, docs and the checklist

**Files:**
- Create: `.github/workflows/pages.yml`, `bad-habits-web/README.md`, `docs/verification/feat-landing-page.md`
- Modify: `docs/verification/README.md` (index), `README.md` (root: a "Website" line with the Pages URL and `bad-habits-web/` in the layout block; in "Builds (EAS)" a release step: upload the APK named `bad-habits.apk`), `CLAUDE.md` (layout block: `bad-habits-web/`, one line on its commands)

- [ ] **Step 1: `pages.yml`:** on push to `main` with paths `bad-habits-web/**`, `design-system/**`, `.github/workflows/pages.yml`, plus `workflow_dispatch`; permissions `contents: read, pages: write, id-token: write`; concurrency group `pages`; job build: checkout, setup-node 22 with npm cache on `bad-habits-web/package-lock.json`, `npm ci`, `npm run build` in `bad-habits-web`, `actions/configure-pages`, `actions/upload-pages-artifact` with `path: bad-habits-web/dist`; job deploy: `actions/deploy-pages`, environment `github-pages`.
- [ ] **Step 2: Docs:** site README (what it is, commands, how screenshots are refreshed, enabling Pages: Settings → Pages → Source "GitHub Actions"). Checklist `feat-landing-page.md`: desktop Chrome and the Pixel, light and dark; scroll the whole film forward and back (no cut between scenes, stairs land on the Finish shot, no jank); 360-wide phone with the address bar showing/hiding; reduced motion on (static, everything visible); JS off; Download button downloads `bad-habits.apk`; GitHub links; keyboard Tab order; Lighthouse mobile ≥ 90 ×4; screenshots show no status bar and only mockup data.
- [ ] **Step 3:** `npm run build` in `bad-habits-web` green; `npx prettier --check` on the changed Markdown if the repo formats it.
- [ ] **Step 4: Commit** `docs(web): pages workflow, readme and checklist`.
