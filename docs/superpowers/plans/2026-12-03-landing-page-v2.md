# Landing page v2 (product page) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `bad-habits-web/` from the v1 scroll film into a light-only, premium "Calm editorial" product page with a live GitHub download count.

**Architecture:** Same Vite + TS site. Task 1 makes it light-only, plain-titled and drops unused assets and the test-count claim. Task 2 adds a pure, tested download-count module that fetches once and fails silent. Task 3 rebuilds `index.html` and the CSS as the product page (complete without JS). Task 4 replaces `src/film/` with short once-only GSAP reveals and the hero fan. Task 5 updates docs and the phone checklist.

**Tech Stack:** Vite, TypeScript strict, GSAP + ScrollTrigger, Vitest + happy-dom, ESLint, Prettier, `@fontsource/lora`.

**Spec:** `docs/superpowers/specs/2026-12-03-landing-page-v2-design.md` (and, for anything it doesn't change, `docs/superpowers/specs/2026-12-03-landing-page-design.md`)

All site paths are under `bad-habits-web/`; run npm/npx commands there.

## Global Constraints

- Light mode only: no `prefers-color-scheme: dark` anywhere; `<meta name="color-scheme" content="light">`; one `theme-color` = token `bg` (`#F6F1E7`).
- `<title>Bad Habits</title>` exactly; `og:title` = `Bad Habits: small steps, lasting change`.
- Links from `src/config.ts` only (download `releases/latest/download/bad-habits.apk`, releases, repo); base `/bad-habits/`; `SITE_URL` unchanged. Every Download button links straight to the APK.
- The only third-party runtime request: `GET https://api.github.com/repos/m0liveira/bad-habits/releases?per_page=100`. Count = Σ `download_count` of assets named exactly `bad-habits.apk`; shown only when ≥ 100, formatted `en-US` ("1,234 downloads"); hidden while loading, on error, rate limit or after a 4 s timeout; cached in `sessionStorage` 10 minutes; no layout shift when it appears.
- Motion: only `transform` and `opacity`; once-only (no replay on scroll back); hero fan ≈ 0.8 s ease-out on load; band reveals rise 24 px + fade ≈ 0.6 s; cards and steps 60 ms stagger; the only scrubbed motion is the hero side phones' small drift; one easing family; no pinning, no smooth-scroll library. Reduced motion → no animation, final state. JS off → complete page; reveal-start styles are applied only by JS.
- Design: tokens only (colours, spacing, radius); buttons radius `md` (14 px), never pills; Lora for headlines, system sans for text; web-only sizes defined once as CSS variables; the lift shadow on phone frames only; no invented numbers.
- Accessibility: one `h1`; headings per section; descriptive link text; visible focus rings; FAQ as native `<details>`; decorative elements `aria-hidden`; WCAG AA; Lighthouse mobile ≥ 90 ×4.
- Prettier `singleQuote`, `semi`, `trailingComma: all`, `printWidth: 100`. LF. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push. The app folder `bad-habits/` must not change.

## Review Focus

1. **GitHub API failure modes:** 403 rate limit, network error, a non-array body, releases without the asset, a hang. The page stays intact with no count. Pinned in Task 2 tests.
2. **Count at the threshold:** 99 → hidden, 100 → "100 downloads", 1234 → "1,234 downloads". Pinned in Task 2 tests.
3. **Layout shift when the count appears:** the meta line reserves its space (or the count is placed where appearing doesn't move anything). Pinned in Task 3 (the element exists empty with fixed line box) and the checklist.
4. **JS off and reduced motion:** all sections visible, no hidden reveal-start states. Pinned in Task 4 tests.
5. **Sticky top bar covering anchored headings:** `scroll-margin-top` on every in-page target. Pinned in Task 3 page test (computed style check is not possible in happy-dom; assert the CSS rule exists in the built CSS) and the checklist.

---

### Task 1: Light only, plain title, lean assets

**Files:**
- Modify: `scripts/tokensToCss.ts` (light only), `src/styles/tokens.css` (regenerated), `scripts/screens.ts` (`SCREENS` without `today-dark`, `detail-dark`), delete `public/screens/today-dark*.webp` and `detail-dark*.webp`, `index.html` (title, og:title, meta color-scheme/theme-color, remove dark `<source>`s), `src/config.ts` (remove `TEST_COUNT_TEXT`) and its uses
- Test: `scripts/__tests__/tokensToCss.test.ts`, `scripts/__tests__/screens.test.ts`, `src/__tests__/config.test.ts`, `src/__tests__/page.test.ts`

- [ ] **Step 1: Failing tests:** `tokensToCss` output has no `prefers-color-scheme` and still `--color-bg: #F6F1E7;`; `SCREENS` equals `['today-light', 'detail', 'level-up', 'finish', 'recap-1']`; `config` has no `TEST_COUNT_TEXT` export; built page: `document.title === 'Bad Habits'`, `og:title` content `Bad Habits: small steps, lasting change`, exactly one `meta[name="theme-color"]` with `#F6F1E7`, `meta[name="color-scheme"]` content `light`, and no element with `media` containing `prefers-color-scheme`.
- [ ] **Step 2:** `npx vitest run` → the new assertions FAIL.
- [ ] **Step 3: Implement;** `npm run tokens`; delete the dark WebPs.
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` → green.
- [ ] **Step 5: Commit** `feat(web): light only, plain title, lean screenshots`.

### Task 2: Live download count

**Files:**
- Create: `src/downloads.ts`
- Test: `src/__tests__/downloads.test.ts`
- Modify: `src/config.ts` (add `RELEASES_API = 'https://api.github.com/repos/m0liveira/bad-habits/releases?per_page=100'`, `APK_ASSET = 'bad-habits.apk'`, `COUNT_MIN = 100`)

**Interfaces (Produces):**
- `sumApkDownloads(releases: unknown): number | null` (pure): sums `download_count` of assets whose `name === APK_ASSET`; returns `null` when `releases` isn't an array; ignores malformed entries.
- `formatDownloads(total: number): string | null` (pure): `null` when `total < COUNT_MIN`, else `` `${total.toLocaleString('en-US')} downloads` ``.
- `loadDownloadCount(deps?: { fetch?: typeof fetch; storage?: Pick<Storage, 'getItem' | 'setItem'>; now?: () => number; timeoutMs?: number }): Promise<string | null>`: returns the formatted text or `null`; never throws; uses the `sessionStorage` cache (key `bh.downloads`, value `{ total, at }`, valid 10 minutes); aborts after `timeoutMs` (default 4000) with `AbortController`; `Accept: application/vnd.github+json`.
- `showDownloadCount(root: Document, text: string | null): void`: fills every `[data-download-count]` element with `text` and removes its `hidden` attribute; does nothing when `text` is `null`.

- [ ] **Step 1: Failing tests:**
  - `sumApkDownloads([{ assets: [{ name: 'bad-habits.apk', download_count: 60 }, { name: 'other.zip', download_count: 999 }] }, { assets: [{ name: 'bad-habits.apk', download_count: 40 }] }])` → `100`; `sumApkDownloads({ message: 'API rate limit exceeded' })` → `null`; `sumApkDownloads([{}, { assets: null }])` → `0`.
  - `formatDownloads(99)` → `null`; `formatDownloads(100)` → `'100 downloads'`; `formatDownloads(1234)` → `'1,234 downloads'`.
  - `loadDownloadCount` with a stub fetch returning 200 + the releases above → `'100 downloads'` and writes the cache; with a fresh cache it doesn't call fetch; with a stale cache (11 minutes) it calls fetch; a 403 response → `null`; a rejecting fetch → `null`; a fetch that never resolves with `timeoutMs: 10` → `null`.
  - `showDownloadCount(document, '1,234 downloads')` fills and unhides two `[data-download-count]` spans; `showDownloadCount(document, null)` leaves them empty and hidden.
- [ ] **Step 2:** `npx vitest run src/__tests__/downloads.test.ts` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** focused tests PASS, then the full check.
- [ ] **Step 5: Commit** `feat(web): live download count from GitHub releases`.

### Task 3: The product page (static, complete without JS)

**Files:**
- Modify: `index.html` (rewritten), `src/styles/base.css`, `src/styles/page.css` (rewritten), `src/sections.ts` (keep link checks and sprout insertion; drop film-only bits), `vite.config.ts` only if the sprout inlining needs a new placeholder, `src/main.ts` (calls `loadDownloadCount` + `showDownloadCount`; the film call is removed here and Task 4 adds the new motion)
- Test: `src/__tests__/page.test.ts` (rewritten for the new structure)

**Interfaces (Produces, for Task 4):** `header.topbar`; `section#hero` with `.hero-copy` and `.hero-phones` holding `.phone[data-pos="left|center|right"]`; `section#features` with `.band` × 5 (`data-feature="levels|today|why|level-up|year"`, each `.band-media` + `.band-copy`); `.cards > .card` × 5; `section#how` with `.steps > .step` × 3; `section#faq` with `details` × 5; `section#download` (closing band); `footer.site-footer`. Two `span[data-download-count][hidden]` (hero meta line and closing band). Phone frames: `.phone > picture > img` with width/height from `SCREEN_SIZE`.

- [ ] **Step 1: Failing test** (`page.test.ts`, on the built HTML):
  - one `h1` with text `Small steps. Lasting change.`;
  - `nav` links to `#how`, `#features`, `#faq`, and to `LINKS.repo`; every `a` whose text is `Download` or `Download for Android` has `href === LINKS.download` (at least 3: top bar, hero, closing band);
  - section ids in order: `hero`, `features`, `how`, `faq`, `download`; 5 `.band` with the `data-feature` values in the order above; their images' `src` contain `finish`, `today-light`, `detail`, `level-up`, `recap-1`; hero phones use `detail`, `today-light`, `finish`;
  - 5 `.card`, 3 `.step`, 5 `details` each with a `summary`;
  - two `[data-download-count]`, both `hidden` and empty;
  - no text `2,600`, no `Built with care` heading; footer has a link to the README with text `Built in the open`, a `Latest release` link to `LINKS.releases`, and `MIT`;
  - every `img` has `alt`, `width`, `height`; all but the hero's have `loading="lazy"`; decorative SVGs `aria-hidden="true"`;
  - the built CSS contains `scroll-margin-top`;
  - a `link[rel="preload"][as="font"]` for a Lora 600 latin woff2 exists, `crossorigin` set, href under `/bad-habits/`.
- [ ] **Step 2:** `npx vitest run src/__tests__/page.test.ts` → FAIL.
- [ ] **Step 3: Implement** the markup and CSS per the spec (Goals 1, 2, 5; copy in the app's voice from the spec), the sticky top bar (border/background state via a `.is-scrolled` class Task 4 toggles; static default = no border), the phone frame in CSS (dark bezel ≈ 8 px at desktop, radius ≈ 32 px, layered lift shadow), alternating bands, responsive from 360 px. Remove v1-only CSS.
- [ ] **Step 4:** full check green; build; capture 1280 and 390 full-page screenshots with JS off and look at them (helper `node "$TEMP/bh-shot/shot.mjs"`; captures outside the repo).
- [ ] **Step 5: Commit** `feat(web): the product page`.

### Task 4: Motion (once-only reveals and the hero fan)

**Files:**
- Delete: `src/film/` (all), its CSS remnants
- Create: `src/motion/index.ts`, `src/motion/__tests__/motion.test.ts`
- Modify: `src/main.ts`, `src/styles/page.css` (only `html.motion` reveal-start rules if needed)

**Interfaces:**
- `startMotion(root: Document, opts: { reduced: boolean }): { kill(): void } | null`: `null` and no changes when `reduced`. Otherwise adds class `motion` to `<html>`, then:
  - hero: `.hero-copy` children fade up (y 16 → 0) then `.phone[data-pos=left|right]` fan from behind center (x toward center, rotation 0 → ∓6°, ≈ 0.8 s `power3.out`), on load;
  - hero drift: one ScrollTrigger scrubbed over the hero's height moves the side phones a few % apart (`xPercent` ±6) and down (`yPercent` 4);
  - each `.band`: `.band-media` y 24 → 0 + opacity, then `.band-copy`, ≈ 0.6 s, `ScrollTrigger` with `once: true` at `top 80%`;
  - `.card` and `.step` groups: 60 ms stagger, `once: true`;
  - top bar: toggles `.is-scrolled` when `scrollY > 8` (ScrollTrigger `onToggle` or a passive scroll listener with rAF);
  - `kill()` reverts everything (`gsap.context().revert()`), removes `motion` and `.is-scrolled`, leaves no inline `style` on animated elements.
- `main.ts` restarts on a change of `(prefers-reduced-motion: reduce)`.

- [ ] **Step 1: Failing tests:** `reduced: true` → `null`, no `motion` class, 0 ScrollTriggers; `reduced: false` → `motion` class, every band's trigger has `once: true` (`ScrollTrigger.getAll()` vars), exactly one scrubbed trigger (the hero drift), no trigger with `pin`; every tweened property in `transform`/`opacity` set (`x, y, xPercent, yPercent, scale, rotation, opacity`); `kill()` → no `motion`/`is-scrolled` class, no `style` attribute under `main` and `header`, 0 triggers; with JS never run, no element in the built HTML has inline `opacity:0` or `visibility:hidden`.
- [ ] **Step 2:** `npx vitest run src/motion` → FAIL.
- [ ] **Step 3: Implement;** delete `src/film/`.
- [ ] **Step 4:** full check green; build; capture 1280 and 390 at the top (after load) and mid-page, plus reduced motion; look at them.
- [ ] **Step 5: Commit** `feat(web): calm once-only motion`.

### Task 5: Docs and checklist

**Files:**
- Modify: `bad-habits-web/README.md` (product page, the count and its API call, light only), `docs/verification/feat-landing-page.md` (replace the film steps: hero fan once, band reveals once, no replay on scroll back, count hidden under 100 / shown above via DevTools override or a fake response, count absent offline, sticky bar not covering headings, light only even with the OS in dark, tab title, Lighthouse ≥ 90 ×4), `docs/superpowers/specs/2026-12-03-landing-page-design.md` (one line at the top: "Superseded in parts by …-v2-design.md")

- [ ] **Step 1:** edit the docs.
- [ ] **Step 2:** `npx prettier --check` on the changed site README and checklist; `npm run build` green.
- [ ] **Step 3: Commit** `docs(web): v2 readme and checklist`.
