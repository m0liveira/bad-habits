# Bad Habits website

The landing page for Bad Habits: a static site (Vite, TypeScript, GSAP) with one scroll film that walks through the app. It has no backend, no analytics and no third-party requests. Live at https://m0liveira.github.io/bad-habits/.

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
- Screenshots: the author's mockup-data shots in `../docs/screenshots/*.png` (git-ignored). `npm run assets` crops and converts them to `public/screens/*.webp` when that folder exists, and keeps the committed WebP files otherwise. To refresh them, load the mockup data in the app, take new shots, drop them in `docs/screenshots/` and run `npm run assets`.
- Links (download, releases, repo) live in one config module. The download link points at `releases/latest/download/bad-habits.apk`, so each release must upload its APK named `bad-habits.apk`.

## Deploying

`.github/workflows/pages.yml` builds and deploys the site on every push to `main` that touches `bad-habits-web/`, `design-system/` or the workflow, and on manual dispatch.

Enabling Pages is a one-time step by the repo owner: **Settings → Pages → Source: GitHub Actions**. Until then the workflow has nothing to deploy to.
