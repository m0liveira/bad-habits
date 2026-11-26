# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Bad Habits is a fully offline Android + iOS habit app (Expo / React Native, TypeScript strict) that helps people reach goals **gradually**, following *Atomic Habits*. It is both the author's daily tool and a portfolio piece, so code quality, tests and CI matter as much as features.

Source of truth, in this order:
1. `docs/superpowers/specs/2026-11-26-bad-habits-design.md` (approved product and engine design)
2. `docs/superpowers/plans/2026-11-26-bad-habits-phase-1.md` (task-by-task implementation plan, being executed)
3. `design-system/bad-habits/MASTER.md` + `tokens.json` (Calm journal look). Where MASTER and the spec disagree, the spec wins.

## Repository layout

```
bad-habits/        the Expo app (package.json, app/, src/, test/, configs); run all npm commands here
design-system/     design tokens, MASTER.md, contrast.py
docs/              spec, plan, verification checklist, screenshots
.github/workflows/ CI (runs inside bad-habits/)
.superpowers/      git-ignored scratch (brainstorm mockups, plan-execution ledger)
```

The plan was written before the app moved into `bad-habits/`: every app path in it (`src/…`, `app/…`, `test/…`, `drizzle/…`, configs) means `bad-habits/<path>`. `docs/` and `design-system/` stay at the repo root, so from the app they are `../docs` and `../design-system`.

## Commands

From `bad-habits/`:

```bash
npm start                      # Expo dev server (Expo Go / dev client)
npm run typecheck              # tsc --noEmit
npm run lint                   # eslint .
npm run format / format:check  # prettier
npm test                       # jest (jest-expo preset)
npx jest src/domain/engine/__tests__/periods.test.ts   # one file
npx jest -t "name of test"                             # one test by name
npx cross-env TZ=Europe/Lisbon npx jest src/domain     # timezone run, as in CI (also America/Sao_Paulo)
npm run db:generate            # drizzle-kit generate (migrations; never hand-edit drizzle/)
```

From the repo root: `python design-system/bad-habits/contrast.py` (WCAG contrast check of the tokens; CI runs it).

## Architecture

Approach A from the spec: **all habit state is recomputed from history.**

- `src/domain/`: pure TypeScript. `types.ts`, `constants.ts`, `engine/` (periods, ladders, period judging, progression/miss rules, streaks, `evaluate()` → `HabitState`), `habitForm.ts`. ESLint blocks it from importing React, React Native, Expo, Drizzle or any other app layer (`eslint.config.js`). Keep it that way.
- `src/data/`: SQLite via expo-sqlite + Drizzle. It stores only habits, revisions, reminders, logs, decisions and settings, never derived state. All writes go through the `Repository` interface. Tests use better-sqlite3 in memory with the same migrations.
- `src/state/`: a Zustand store that loads bundles, writes through the repository, and exposes memoized `evaluate()` results. It refreshes `today` on foreground and at midnight.
- `src/theme/`, `src/ui/`: tokens from `../design-system/bad-habits/tokens.json`, accessed through `useTheme()`, plus token-driven primitives. No raw hex or ad-hoc font sizes in components.
- `src/features/<screen>/` and the thin route files in `app/` (Expo Router): Home, Detail, Create/Edit, Completed, Settings, moments. `src/notifications/`: reminders, notification actions, evening check. `src/i18n/`: every user-facing string.

Rules the code relies on:
- Dates are local `YYYY-MM-DD` strings. Date math uses `Date.UTC`/`getUTC*` on calendar dates, never by adding milliseconds, so results don't depend on the device timezone.
- Minutes are stored as integers and money as integer cents. Currency is display only.
- Engine thresholds and ladder rules live in `src/domain/constants.ts` and spec §5. Change them there, with tests.
- Copy is kind and never shaming (MASTER §7). Misses use the `miss` token, never red. `danger` is only for destructive actions.

## Working conventions

- **Android first:** the author verifies on a Google Pixel. iOS must build via EAS and run in Expo Go. No app-store release in phase 1.
- Device and visual checks that need the author's phone are collected in `docs/verification/phase-1-device-checklist.md`.
- Use `npx expo install` for Expo-managed packages so versions match the SDK (currently SDK 58, TypeScript 6).
- Line endings are LF (`.gitattributes` at the repo root).
