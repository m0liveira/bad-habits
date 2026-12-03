# Bad Habits website

The landing page for Bad Habits: a static, light-only product page (Vite, TypeScript, GSAP). It has no backend, no analytics and no cookies, and makes one third-party request: the download count (see below). Live at https://m0liveira.github.io/bad-habits/.

## The page

Top to bottom: a sticky top bar (the Download button, plus links to How it works, Features, FAQ and GitHub, which hide under 760 px), the hero (headline, Download for Android, three fanned phones), five feature bands (Levels, Today, Your why, Level up, Your year), a row of small feature cards, How it works (three steps), the FAQ (native `<details>`), a closing download band with the install steps, and the footer. Every Download button links straight to the APK.

It is light only: the colour variables come from the light values in `tokens.json`, and there is no dark mode.

## Motion

Short and once-only; only `transform` and `opacity` move, with one easing family.

- The hero plays once on load: the text fades up, then the side phones fan out from behind the front one. While scrolling, the side phones drift slightly apart. That drift is the only scrubbed motion.
- Each band rises 24 px and fades in once as it arrives, and the cards and steps follow with a 60 ms stagger. Nothing replays when you scroll back up.
- With reduced motion on, nothing animates and everything shows in its final state. With JavaScript off, the full page shows: the reveal-start styles are applied only by JS.
- A small inline script in the head holds the hero hidden until the entrance can start, so it never flashes and blanks. It lets go on its own after 2.5 s if the motion script is slow.
- The top bar gains a hairline after the first scroll. That is state, so it also happens with reduced motion.

## The download count

The hero and the closing band can show "1,234 downloads". The browser makes one request, `GET https://api.github.com/repos/m0liveira/bad-habits/releases?per_page=100`, and sums `download_count` over the assets named exactly `bad-habits.apk` in every release. The count shows only from 100 up. It stays hidden while loading and on any failure: an error, a 4 s timeout, or the rate limit (60 requests an hour per IP). The answer is cached in `sessionStorage` (`bh.downloads`) for 10 minutes. The count sits out of flow on its own centred line under the meta line, in the space the next block's margin already leaves, so nothing shifts when it appears.

## Commands

From `bad-habits-web/`:

```bash
npm install
npm run dev            # Vite dev server
npm run build          # tokens, assets, typecheck, then vite build into dist/
npm run preview        # serve dist/ under /bad-habits/
npm test               # vitest
npm run typecheck
npm run lint
npm run format:check   # npm run format to fix
```

## Where things come from

- Colours, type and spacing: `../design-system/bad-habits/tokens.json`, turned into CSS variables by `npm run tokens`.
- Logo, sprout, favicon and share image: `../design-system/bad-habits/logo/logo.json`, rendered by `npm run assets`.
- Screenshots (mockup data only, never real habits): the author's mockup-data shots in `../docs/screenshots/*.png` (git-ignored). `npm run assets` crops and converts them to `public/screens/*.webp` when that folder exists, and keeps the committed WebP files otherwise. To refresh them, load the mockup data in the app, take new shots, drop them in `docs/screenshots/` and run `npm run assets`.
- Links (download, releases, repo) live in one config module. The download link points at `releases/latest/download/bad-habits.apk`, so each release must upload its APK named `bad-habits.apk`.

## Deploying

`.github/workflows/pages.yml` builds and deploys the site on every push to `main` that touches `bad-habits-web/`, `design-system/` or the workflow, and on manual dispatch.

Enabling Pages is a one-time step by the repo owner: **Settings → Pages → Source: GitHub Actions**. Until then the workflow has nothing to deploy to.
