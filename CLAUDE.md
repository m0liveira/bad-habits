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
bad-habits/        the Expo app (package.json, app/, src/, test/, modules/, configs); run all npm commands here
bad-habits-web/    the landing page (Vite, own package.json); its npm commands (dev, build, test, lint) run there
design-system/     design tokens, MASTER.md, contrast.py, logo/ (the logo master and its SVGs)
docs/              spec, plan, verification checklist, screenshots
.github/workflows/ CI (ci.yml: app job in bad-habits/, web job in bad-habits-web/) and the Pages deploy (pages.yml)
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
npm test -- --coverage         # CI also expects src/domain/engine >= 95% lines
npx jest src/domain/engine/__tests__/periods.test.ts   # one file
npx jest <path> -t "<name of test>"                      # one test by name
npx cross-env TZ=Europe/Lisbon npx jest src/domain     # timezone run, as in CI (also America/Sao_Paulo)
npm run db:generate            # drizzle-kit generate (migrations; never hand-edit drizzle/)
npm run brand:icons            # renders the logo SVGs and assets/ icons + splash PNGs from logo.json
npx expo export --platform android   # checks the bundle compiles; may rewrite tsconfig.json, revert that
```

From the repo root: `python design-system/bad-habits/contrast.py` (WCAG contrast check of the tokens; CI runs it).

EAS profiles are in `bad-habits/eas.json` (development client, preview APK, production placeholder); builds need the author's Expo account.

## Architecture

Approach A from the spec: **all habit state is recomputed from history.**

- `index.ts` is the app entry (`main` in package.json). It imports `src/notifications/backgroundTask` before `expo-router/entry`, because Android runs the bundle headless for a notification action and no route is loaded then. Keep that import first.
- `src/domain/`: pure TypeScript. `types.ts`, `constants.ts`, `engine/` (periods, ladders, period judging, progression/miss rules, streaks, `evaluate()` → `HabitState`; a `restored` decision after a `completed` one is a restart, and `startedOn`, `startTarget`, `cumulativeTotal` and `journeyPeriods` describe the current journey, not the whole life), `habitForm.ts`, `yesNo.ts` (`periodLogs`: the logs of a yes/no habit inside one period), `recap.ts` (the year in review: `buildRecap()` and `recapYears()` from habits, history and their `evaluate()` state). ESLint blocks it from importing React, React Native, Expo, Drizzle or any other app layer (`eslint.config.js`). Keep it that way.
- `src/data/`: SQLite via expo-sqlite + Drizzle. It stores only habits, revisions, reminders, logs, decisions and settings, never derived state. All writes go through the `Repository` interface. A habit has an `icon` (a key from `src/domain/icons.ts`, `'unknown'`, the "?", is a valid choice and the default; drawn by `src/ui/HabitIcon`) and a `unit` that names what a count habit counts (null for other measures); its `unitOne` is the singular of that unit, and null falls back to `singularOf`. The old `emoji` column stays in the table, unused and written empty. The groups the person closed, on Home (`groupKey`) and the Completed and Archived years (`yearGroupKey`), are one device-local setting (`home.closedGroups`, kept in the store as `closedGroups`): not an `AppSettings` key, not exported, and kept through a restore like the other device keys.
- `src/state/`: a Zustand store that loads bundles, writes through the repository, and exposes memoized `evaluate()` results. It refreshes `today` on foreground and at midnight (`useDayRollover`).
- `src/shell/`: app wiring used by the route files (never name a folder `src/app/`: Expo Router would take it as the routes root instead of `app/`): `AppProviders`, `StartupGate` (fonts, migrations, store load before any screen), `AppStack`, `NotificationsBridge`.
- `src/theme/`, `src/ui/`: tokens from `../design-system/bad-habits/tokens.json`, accessed through `useTheme()`, plus token-driven primitives. No raw hex or ad-hoc font sizes in components. Shared pieces to reuse: `SegmentedTabs` (Home period tabs, Completed/Archived), `SlidingPill` (the selection fill that slides behind `SegmentedTabs` and `SegmentedControl`), `GroupHeader` (a heading that opens and closes its group), `ReadOnlyValue` (a locked form value with the reason), `ConfirmDialog` (the app's own dialog, never `Alert`), `FormGroup` (a titled card: the habit form and Settings), `EmptyState` (drawing + title, `journal` or `shelf`), `HabitIcon` (draws a habit's `icon` key), `useBottomSpace()` (bottom padding so lists clear the floating tab bar), `ScrollFade` (fade band under a header), `SlidingText` (one-line titles that slide to show their end), `EmptyPage` (centres an empty state), `useLift()` (the shared shadow of floating surfaces: none in dark), `useKeepInView` (keeps a focused field above the keyboard, also in `Sheet`'s scroll) and, in `src/shell/`, `FloatingTabBar`.
- `src/features/<screen>/` (home, detail, habitForm, logging, moments, completed, settings, share, recap, brand, onboarding) and the thin route files in `app/` (Expo Router). Each feature keeps its pure view-model in a `*Model.ts` next to the components.
- `src/backup/`: the backup file (`backupFile.ts`: format, validation, snapshot of every table and the exported settings) and `backupService.ts` (export through the share sheet, pick and read a file, the safety copy behind Restore previous data). Import replaces everything in one `Repository` transaction after full validation, and Delete all is an import of `emptyBackup()`. `applyBackup` keeps mockup habits (ids starting with `MOCK_ID_PREFIX`, `mockIds.ts`) from replacing the safety copy: mockup-only data saves none, and mixed data throws `ProtectedCopyError` while a copy exists (restoring the copy still works). One replacement runs at a time, and the new copy waits as `previous-data.next.json` until the replace commits (`COPY_PENDING_KEY`; never make it a device key).
- `src/features/share/`: sharing one habit. `sharePayload.ts` builds the fresh-start draft and the `badhabits://share?h=<base64url JSON>` link (QR only up to `QR_MAX_LINK_BYTES`); `ShareSheet` is opened from Detail. `app/share.tsx` reads the link and shows the form in `shared` mode, which runs the normal validation and saves like create.
- The logo: the master is `design-system/bad-habits/logo/logo.json` (shapes on the 108 adaptive grid, fills as token names; README there). `bad-habits/scripts/renderBrand.mjs` (`npm run brand:icons`, `@resvg/resvg-js`, a devDependency never imported by app code) renders the logo SVGs and every icon and splash PNG in `assets/`; never edit those by hand. `src/features/brand/`: `logoShapes.ts` (shapes with the scheme's colours, the splash geometry, `SPLASH_IMAGE_WIDTH` = `imageWidth` in `app.json`) and `Logo`.
- Onboarding: seen is the device key `onboarding.seen`, three states: absent (an install from before onboarding), `false` (the phone was fresh, unseen with no habits, when first launched; store `onboardingPending`, `markOnboardingPending()`) and `true` (store `onboardingSeen`, `markOnboardingSeen()`; within a run it never goes back to false, even through a reload after a failed write). It is in `DEVICE_SETTING_KEYS`, so never exported or imported and kept through a restore, Delete all and the safety copy; but importing a backup with habits (or Restore previous) while unseen marks it seen. `src/features/onboarding/onboardingGate.ts` (`shouldShowOnboarding`, `remembersFreshPhone`) decides once per launch; `OnboardingLaunch` (in `app/_layout.tsx`, inside `StartupGate`) holds the stack until it knows, stores a fresh phone as `false`, marks an absent phone with habits seen silently, and on a plain launch of an unseen phone with no habits or with `false` makes the tabs redirect to `/onboarding?mode=first` so onboarding is the root. A start from a notification or link never shows or marks it. The launch source is read once per run with `launchSourceAtStart()`, shared with the splash. `OnboardingScreen` (pages in `pages.tsx`) marks seen only in `first` mode, on any way out (Skip, Android Back on page 1, Not now, Add your first habit), and replaces itself with Today; `/onboarding?mode=replay` (Settings → About) never changes seen and ends back on Settings. While onboarding shows, `NotificationsBridge` holds back the first-launch permission request.
- `plugins/withDayNightTheme.js`: Expo config plugin that makes the native Android theme DayNight and sets `forceDarkAllowed=false`. Without it Android's expanded dark theme repaints the app (and overrides the in-app Light choice). Native changes need a new EAS build.
- `modules/app-night-mode`: the app's only own native code, a local Expo module (Kotlin, Android only, found by autolinking in `modules/`). `setAppNightMode('system' | 'light' | 'dark')` calls `UiModeManager.setApplicationNightMode` (AUTO / NO / YES) on API 31+, so the native splash, status bar and system dialogs of the next launch follow the app's Theme instead of the phone; a no-op below API 31, on iOS and in Expo Go (the JS wrapper finds no module). `useAppNightMode()` (`src/theme/`, mounted in `AppProviders`) calls it once the store has loaded and on every `settings.theme` change (Settings, restore, Delete all). After it, `useColorScheme()` reports the app's mode, so 'system' still follows the phone (AUTO) and the `SplashOverlay`'s first frame matches the native splash. It relies on `uiMode` in the activity's `configChanges` (Expo's default) so a change doesn't recreate the activity. Mocked in `jest.setup.ts`. Changing it needs a new EAS build.
- `src/notifications/`: reminder planning (`plan.ts`), scheduling and sync, the notification categories/actions, the background task and the evening check. `src/i18n/`: every user-facing string. `src/dev/`: development-build tools behind the Developer gallery. `mockData.ts` and `mockHistory.ts` build the mockup data (a whole phone of believable habits dated back from today, as a backup file), which `MockDataButton` loads through `applyBackup`; `NotificationDiagnostics` checks what the phone has scheduled.

## Testing

- Tests sit in `__tests__/` next to the code. Shared helpers are in `bad-habits/test/`: `renderWithProviders`, `fakeRepository` (in-memory `Repository`), `factories` and `testDb` (better-sqlite3 in memory with the real migrations).
- React Native Testing Library v14: `render`, `fireEvent` and friends are async, so `await` them.
- `jest.setup.ts` mocks gesture-handler, `@gorhom/bottom-sheet` (content mounts between `present()` and `dismiss()`), expo-notifications, expo-task-manager, expo-haptics and expo-crypto. Screens that depend on focus mock `useIsFocused`.

Rules the code relies on:
- Dates are local `YYYY-MM-DD` strings. Date math uses `Date.UTC`/`getUTC*` on calendar dates, never by adding milliseconds, so results don't depend on the device timezone.
- Minutes are stored as integers and money as integer cents. Currency is display only.
- Caps live in `src/domain/constants.ts`: `MAX_LOG_VALUE` per log entry (count 999, minutes 1,440, money 1,000,000) and `maxGoalValue` for goals (minutes scale with the period). The store refuses larger logs; screens read typed amounts through `features/logging/readAmount.ts`.
- State is derived only by `evaluate()`; never persist or cache derived fields. Every write goes through `Repository`.
- Migrations come only from `npm run db:generate`; never hand-edit `drizzle/`.
- Engine thresholds and ladder rules live in `src/domain/constants.ts` and spec §5. Change them there, with tests.
- Copy is kind and never shaming (MASTER §7). Misses use the `miss` token, never red. `danger` is only for destructive actions; the soft red `error` token is for required marks and field errors.

## Working conventions

- **Android first:** the author verifies on a Google Pixel. iOS must build via EAS and run in Expo Go. No app-store release in phase 1.
- Device and visual checks that need the author's phone live in `docs/verification/`, one file per branch (`<branch-name>.md`, slashes as dashes) indexed in `docs/verification/README.md`, which also holds the shared phone setup. A new feature branch adds its own checklist file instead of editing another branch's.
- Use `npx expo install` for Expo-managed packages so versions match the SDK (currently SDK 58, TypeScript 6).
- Line endings are LF (`.gitattributes` at the repo root).
