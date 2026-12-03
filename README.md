# Bad Habits

A fully offline Android and iOS habit app that helps you reach a goal **gradually**, using the methods from James Clear's *Atomic Habits*: start small, track visibly, never miss twice, make it obvious, make it satisfying, and keep your personal "why" in front of you when you are most likely to give up. It is the author's daily tool and a portfolio piece: a tested domain core, a typed data layer with migrations, and CI.

Three kinds of habit: build up, cut down and fixed target. Build-up and cut-down habits move through gradual levels with forgiving miss rules.

## Repository layout

```
bad-habits/        the Expo app (package.json, app/, src/, test/, configs); run npm commands here
bad-habits-web/    the landing page (Vite, own package.json); run its npm commands there
design-system/     design tokens, MASTER.md, contrast.py
docs/              spec, plan, device verification checklist, screenshots
.github/workflows/ CI and the Pages deploy (pages.yml)
```

## Commands

From `bad-habits/`:

```bash
npm install
npm start                      # Expo dev server (Expo Go or a dev client)
npm test                       # jest
npx jest path/to/file.test.ts -t "name of test"   # one file / one test
npm run typecheck              # tsc --noEmit
npm run lint                   # eslint
npm run format:check           # prettier (npm run format to fix)
npm run db:generate            # drizzle-kit: create a migration after a schema change
```

From the repo root: `python design-system/bad-habits/contrast.py` (WCAG contrast check of the design tokens).

## Website

The landing page will be at https://m0liveira.github.io/bad-habits/ once GitHub Pages is enabled (source in `bad-habits-web/`, see its README; deployed by `.github/workflows/pages.yml`).

## Builds (EAS)

Profiles are in `bad-habits/eas.json`. From `bad-habits/`:

```bash
npx eas-cli login
npx eas-cli build --profile development --platform android   # dev client, then: npx expo start --dev-client
npx eas-cli build --profile preview --platform android       # installable APK
```

iOS runs in Expo Go (`npm start`, scan the QR code). The `production` profile is a placeholder for a later store phase; there is no store release in phase 1. The application id is `dev.badhabits.app` (`android.package` and `ios.bundleIdentifier` in `app.json`); change it before the first store build if you want a different one.

Release step: attach the preview APK to the GitHub release named exactly `bad-habits.apk`. The website's Download button links to `releases/latest/download/bad-habits.apk`.

## Architecture

All habit state is recomputed from history. The pure TypeScript **domain engine** (`src/domain`: periods, ladders, judging, progression, streaks, `evaluate()`) turns a habit's revisions and logs into a `HabitState`. The **data** layer (`src/data`, SQLite via expo-sqlite and Drizzle) stores only habits, revisions, reminders, logs, decisions and settings, behind a `Repository`. The **state** layer (`src/state`, Zustand) loads bundles, writes through the repository and exposes memoized `evaluate()` results. **Features** (`src/features`) and the thin Expo Router files in `bad-habits/app/` render them with the design tokens (`src/theme`, `src/ui`) and strings from `src/i18n`. Reminders and notification actions live in `src/notifications`.

## Docs

- [Design spec](docs/superpowers/specs/2026-11-26-bad-habits-design.md)
- [Phase 1 plan](docs/superpowers/plans/2026-11-26-bad-habits-phase-1.md)
- [Design system](design-system/bad-habits/MASTER.md)
- [Device verification checklists](docs/verification/README.md)
