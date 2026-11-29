# Bad Habits Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build phase 1 of Bad Habits: an offline Expo/React Native habit app with gradual levels, forgiving miss rules, logging and backfill, reminders, and the Home, Detail, Create/Edit, Completed, and Settings screens in the Calm journal design.

**Architecture:** A pure TypeScript rules engine (`src/domain/engine/`) recomputes all habit state from settings, revisions, logs, and decisions (spec §5.1, approach A). SQLite via Drizzle stores only those inputs. A Zustand store loads them, writes through a repository interface, and exposes memoized engine results to Expo Router screens built from token-driven UI primitives.

**Tech Stack:** Expo SDK (latest stable), React Native, TypeScript strict, Expo Router, expo-sqlite + Drizzle ORM/drizzle-kit, Zustand, i18next/react-i18next, expo-notifications, expo-haptics, react-native-reanimated, react-native-gesture-handler, @gorhom/bottom-sheet, lucide-react-native + react-native-svg, @expo-google-fonts/lora, Jest (jest-expo) + React Native Testing Library, better-sqlite3 (tests only), ESLint + Prettier, GitHub Actions, EAS Build.

**Spec:** `docs/superpowers/specs/2026-11-26-bad-habits-design.md` (approved). **Design system:** `design-system/bad-habits/MASTER.md` + `tokens.json` + `contrast.py`. Executors read all three. Where MASTER and the spec disagree, the spec wins (MASTER says so itself).

## Global Constraints

- Fully offline: no network calls, no analytics, no accounts (spec §2, §3). Fonts ship in the bundle.
- Android first: every feature must work and be verified on the author's Google Pixel; iOS must build via EAS and run in Expo Go; iOS notification actions may fall back to opening the app (spec §3, §7).
- No store release in phase 1; distribution is an EAS internal-distribution APK (spec §3).
- TypeScript `strict: true`; lint and Prettier enforced; CI runs typecheck, lint, format check, tests, and `python design-system/bad-habits/contrast.py` on every push (spec §10, MASTER §9).
- `src/domain/**` must not import `react`, `react-native`, `expo-*`, `drizzle-orm`, or anything under `src/data`, `src/state`, `src/ui`, `src/features` (enforced by ESLint `no-restricted-imports`, Task 1).
- Dates are local `YYYY-MM-DD` strings (`ISODate`); date arithmetic is done on calendar dates, never by adding milliseconds (spec §4).
- Minutes are stored as integer minutes; money as integer cents; currency is display only, default `EUR` (spec §6).
- Thresholds: level-up after 14 good days / 4 good weeks / 2 good months; finish after 28 / 8 / 4 good periods at the final level (spec §5.4).
- Ladder step is 20% of F (build up) or 20% of (B − L) (cut down); default start 20%; money rounds to the nearest 5 currency units = 500 cents (spec §5.2).
- Components use semantic tokens through `useTheme()` only: no raw hex, no ad-hoc font sizes (MASTER §1, §8).
- Touch targets ≥ 48dp with ≥ 8dp spacing; text ≥ 12dp; numbers use `tabular-nums` (MASTER §2, §4).
- `danger` color only for destructive actions; misses use `miss` (soft clay), never red; state is never color-only (MASTER §1, §8).
- All user-facing strings go through i18n keys in `src/i18n/en.ts`; copy follows MASTER §7 (kind, no exclamation marks except celebrations, no guilt).
- Motion animates `transform`/`opacity` only; honor reduced motion with a 120ms crossfade (MASTER §6).
- History is never pruned; IDs are UUIDs; `SCHEMA_VERSION` is exported (spec §9).
- Notifications: at most one reminder per habit plus one evening check (MASTER §8).

## Review Focus

1. **Day rollover while the app stays open** (past midnight, or resumed next morning): `today` must advance, yesterday's period closes, and cards/levels update without a restart. Pinned in Task 10 (`refreshToday` + `useDayRollover` tests).
2. **Calendar edge dates**: DST change days (e.g. 2026-03-29 in Europe), Feb 29 2028, month lengths 28–31, and a week start other than Monday. Period math must produce the same periods regardless of the device timezone. Pinned in Task 2 (`periods.test.ts`, run with `TZ=Europe/Lisbon` and `TZ=America/Sao_Paulo`).
3. **Amount input in euro-style locales**: "12,50", "12.50", " 12 ", "0", "-3", "", "abc", and "1.234,50". The expected result is cents or a field error, never `NaN` written to the DB. Pinned in Task 11 (`parseAmountInput` tests) and Task 16 (AmountSheet test).
4. **Editing the goal of an in-progress habit to below its current target** (e.g. Read at 24 min, final goal changed from 30 to 20): the user should land on the final level of the new ladder with the counter kept, and nothing should crash or go negative. Pinned in Task 5 (`mapLevelOnRevision` tests) and Task 7 (evaluate revision test).
5. **Notification action tapped for a habit that was deleted, archived, or completed** (or for a date before creation): this must be a no-op without a crash, and must never write a log for a non-active habit. Pinned in Task 23 (`handleNotificationAction` tests).

---

## File Structure

```
app/                                  Expo Router routes (thin: render a feature screen)
  _layout.tsx                         providers, fonts/splash, DB migrations, Stack
  (tabs)/_layout.tsx                  bottom tabs Habits · Completed · Settings
  (tabs)/index.tsx                    → HomeScreen
  (tabs)/completed.tsx                → CompletedScreen
  (tabs)/settings.tsx                 → SettingsScreen
  habit/new.tsx                       → HabitFormScreen (modal, create)
  habit/[id]/index.tsx                → DetailScreen
  habit/[id]/edit.tsx                 → HabitFormScreen (modal, edit)
  habit/[id]/finish.tsx               → FinishScreen (modal)
  dev/gallery.tsx                     __DEV__-only UI gallery for visual checks
src/domain/                           PURE TS. No RN/Expo/DB imports.
  types.ts                            Habit, Revision, LogEntry, Decision, enums, ISODate
  constants.ts                        thresholds, step ratio, rounding units, SCHEMA_VERSION
  engine/periods.ts                   date + period math
  engine/ladder.ts                    ladders and rounding
  engine/periodResults.ts             sums, judging, warm-up, status windows
  engine/progression.ts               level/counter/miss reducer, revision mapping
  engine/streak.ts                    streak reducer, cumulative totals
  engine/evaluate.ts                  evaluate() → HabitState
  engine/index.ts                     public exports
  habitForm.ts                        HabitDraft, validation, preview, intention sentence
src/data/
  schema.ts                           Drizzle tables
  client.ts                           expo-sqlite + drizzle instance, useDbMigrations
  mappers.ts                          row ⇄ domain
  repository.ts                       Repository interface + createRepository(db)
drizzle/                              generated SQL migrations + migrations.js
drizzle.config.ts
src/state/
  store.ts                            Zustand store factory, StoreProvider, useAppStore
  selectors.ts                        memoized evaluate, home sections
  acknowledgements.ts                 seen level-ups / finish per habit
  useDayRollover.ts                   foreground + midnight refresh
src/lib/
  clock.ts                            todayISO(), msUntilNextMidnight()
  format.ts                           amount formatting/parsing
  feedback.ts                         haptics wrappers
  uuid.ts                             uuid() via expo-crypto
src/i18n/
  index.ts  en.ts  i18next.d.ts
src/theme/
  tokens.ts                           tokens.json → typed RN values
  ThemeProvider.tsx                   useTheme(), theme setting resolution
  fonts.ts                            Lora font map + useAppFonts()
src/ui/                               token-driven primitives
  Text.tsx Touchable.tsx Button.tsx Card.tsx SectionHeader.tsx ProgressBar.tsx
  QuickLogButton.tsx SegmentedControl.tsx Field.tsx TextField.tsx Sheet.tsx
  Snackbar.tsx Screen.tsx motion.ts
src/features/
  home/        HomeScreen.tsx HabitCard.tsx homeModel.ts
  logging/     AmountSheet.tsx useLogAction.ts
  habitForm/   HabitFormScreen.tsx KindFields.tsx ReminderFields.tsx PreviewBox.tsx useHabitForm.ts
  detail/      DetailScreen.tsx Staircase.tsx NextLevelMeter.tsx PeriodBox.tsx Calendar.tsx
               calendarModel.ts StreakRow.tsx DaySheet.tsx
  moments/     LevelUpSheet.tsx FinishScreen.tsx momentsModel.ts
  completed/   CompletedScreen.tsx
  settings/    SettingsScreen.tsx
src/notifications/
  plan.ts  scheduler.ts  categories.ts  actions.ts  permissions.ts
test/
  fakeRepository.ts  testDb.ts  renderWithProviders.tsx  factories.ts
.github/workflows/ci.yml
eas.json  app.json  babel.config.js  metro.config.js  jest.config.js  eslint.config.js  .prettierrc
```

Tests sit next to the code in `__tests__/` folders (e.g. `src/domain/engine/__tests__/ladder.test.ts`).

---

## Milestone 0: Foundation

### Task 1: Expo project scaffold, tooling, and CI

**Files:**
- Create: `package.json`, `app.json`, `tsconfig.json`, `babel.config.js`, `metro.config.js`, `jest.config.js`, `jest.setup.ts`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `.github/workflows/ci.yml`, `app/_layout.tsx` (placeholder), `app/index.tsx` (placeholder), `src/domain/__tests__/sanity.test.ts`
- Modify: `.gitignore` (append Expo/Node entries; keep `.superpowers/`)

**Interfaces:**
- Produces: npm scripts `start`, `android`, `ios`, `typecheck` (`tsc --noEmit`), `lint` (`eslint .`), `format` / `format:check` (Prettier), `test` (`jest`), `db:generate` (`drizzle-kit generate`). Path alias `@/*` → `src/*`.

- [ ] **Step 1: Create a feature branch:** `git checkout -b feat/phase-1`
- [ ] **Step 2: Scaffold in place** with `npx create-expo-app@latest . --template blank-typescript` (keep the existing `docs/`, `design-system/`, `LICENSE`, `README.md`). Then install deps: `npx expo install expo-router expo-sqlite expo-notifications expo-haptics expo-localization expo-crypto expo-font expo-splash-screen expo-task-manager react-native-reanimated react-native-gesture-handler react-native-safe-area-context react-native-screens react-native-svg @expo-google-fonts/lora` and `npm i drizzle-orm zustand i18next react-i18next lucide-react-native @gorhom/bottom-sheet` and `npm i -D drizzle-kit better-sqlite3 @types/better-sqlite3 @testing-library/react-native jest-expo jest @types/jest eslint eslint-config-expo prettier eslint-config-prettier babel-plugin-inline-import`.
- [ ] **Step 3: Configure** `app.json`: `name: "Bad Habits"`, `slug: "bad-habits"`, `scheme: "badhabits"`, `userInterfaceStyle: "automatic"`, `android.package: "dev.badhabits.app"` *(placeholder ID; author may change)*, `ios.bundleIdentifier: "dev.badhabits.app"`, plugins `expo-router`, `expo-sqlite`, `expo-notifications`, `expo-font`, `expo-splash-screen`; `main: "expo-router/entry"`. `tsconfig.json` extends `expo/tsconfig.base`, `strict: true`, `resolveJsonModule: true`, paths `@/*`. `babel.config.js`: `babel-preset-expo` + `["inline-import", { extensions: [".sql"] }]` + reanimated plugin last. `metro.config.js`: add `"sql"` to `resolver.sourceExts`.
- [ ] **Step 4: ESLint flat config** extending `eslint-config-expo` + `eslint-config-prettier`, plus an override for `src/domain/**/*.ts` with `no-restricted-imports` patterns `["react", "react-native", "expo-*", "drizzle-orm*", "@/data/*", "@/state/*", "@/ui/*", "@/features/*"]`.
- [ ] **Step 5: Jest config**: preset `jest-expo`, `setupFilesAfterEnv: ["./jest.setup.ts"]` (mocks: `react-native-reanimated/mock`, `expo-haptics`, `expo-notifications` as jest.fn module), `moduleNameMapper` for `@/`, `transformIgnorePatterns` per the jest-expo docs including `lucide-react-native|@gorhom`.
- [ ] **Step 6: Write a sanity test** `src/domain/__tests__/sanity.test.ts`: `expect(1 + 1).toBe(2)`. Run `npm test`. Expected: 1 passed.
- [ ] **Step 7: CI workflow** `.github/workflows/ci.yml` on `push` and `pull_request`: ubuntu-latest, `actions/setup-node` with Node 22 + npm cache, `actions/setup-python` 3.12, steps `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test -- --ci`, `TZ=Europe/Lisbon npm test -- --ci src/domain`, `TZ=America/Sao_Paulo npm test -- --ci src/domain`, `python design-system/bad-habits/contrast.py`.
- [ ] **Step 8: Verify locally:** `npm run typecheck && npm run lint && npm run format:check && npm test && python design-system/bad-habits/contrast.py`. Expected: all exit 0; the contrast script prints only `OK` rows.
- [ ] **Step 9: Visual smoke:** `npx expo start`, open in Expo Go on the Pixel. Expected: the placeholder screen renders with no red box.
- [ ] **Step 10: Commit** `git add -A && git commit -m "chore: scaffold Expo app with tooling and CI"`, then push the branch and confirm the CI run is green on GitHub (`gh run watch`).

---

## Milestone 1: Rules engine (pure TypeScript)

All tests in this milestone run in plain Jest (no RN rendering). Test factories go in `test/factories.ts`: `makeHabit(overrides?: Partial<Habit>): Habit`, `makeRevision(overrides?: Partial<Revision>): Revision`, `makeLog(date: ISODate, value: number, habitId?: string): LogEntry`, `makeDecision(type: DecisionType, at: ISODate, payload?: DecisionPayload): Decision`, and `dailyLogs(from: ISODate, to: ISODate, value: number): LogEntry[]`.

### Task 2: Domain types, constants, and period math

**Files:**
- Create: `src/domain/types.ts`, `src/domain/constants.ts`, `src/domain/engine/periods.ts`, `test/factories.ts`
- Test: `src/domain/engine/__tests__/periods.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type ISODate = string; // 'YYYY-MM-DD', local calendar date
  export type Kind = 'build_up' | 'cut_down' | 'fixed';
  export type Measure = 'check' | 'count' | 'minutes' | 'money';
  export type Period = 'day' | 'week' | 'month';
  export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday, 1 = Monday
  export type HabitStatus = 'active' | 'completed' | 'archived';
  export interface Habit { id: string; name: string; emoji: string; kind: Kind; measure: Measure; period: Period;
    weekStart: Weekday; why: string | null; identity: string | null; createdOn: ISODate; status: HabitStatus; sortOrder: number }
  export interface Revision { id: string; habitId: string; effectiveFrom: ISODate;
    finalGoal: number | null; startPercent: number | null; startTarget: number | null; // build_up
    baseline: number | null; limit: number | null;                                   // cut_down
    target: number | null; finalTotal: number | null; endless: boolean }              // fixed
  export interface LogEntry { id: string; habitId: string; date: ISODate; value: number; createdAt: string }
  export type DecisionType = 'level_up_goal' | 'keep_guarding' | 'completed' | 'archived' | 'restored';
  export type DecisionPayload = { newFinalGoal?: number; newFinalTotal?: number } | null;
  export interface Decision { id: string; habitId: string; type: DecisionType; at: ISODate; payload: DecisionPayload }
  export interface Reminder { habitId: string; enabled: boolean; time: string /* 'HH:mm' */; daysMask: number /* bit 0 = Sunday */; whenWhere: string | null }
  export interface PeriodRange { start: ISODate; end: ISODate } // end inclusive
  ```
  `startTarget` is an addition to spec §9's indicative columns: it lets a "level up" revision continue from the current target (spec §5.6).
- Produces (`constants.ts`): `LEVEL_UP_THRESHOLD: Record<Period, number> = { day: 14, week: 4, month: 2 }`, `FINISH_THRESHOLD: Record<Period, number> = { day: 28, week: 8, month: 4 }`, `STEP_RATIO = 0.2`, `DEFAULT_START_PERCENT = 20`, `START_PERCENT_MIN = 10`, `START_PERCENT_MAX = 100`, `START_PERCENT_STEP = 10` *(slider bounds are the plan's call)*, `ROUNDING_UNIT: Record<Measure, number> = { check: 1, count: 1, minutes: 1, money: 500 }`, `SCHEMA_VERSION = 1`.
- Produces (`periods.ts`): `parseISO(d: ISODate): { y: number; m: number; d: number }`, `addDays(d: ISODate, n: number): ISODate`, `diffDays(a: ISODate, b: ISODate): number` (b − a), `dayOfWeek(d: ISODate): Weekday`, `periodRangeFor(d: ISODate, period: Period, weekStart: Weekday): PeriodRange`, `daysInRange(r: PeriodRange): number`, `enumeratePeriods(from: ISODate, to: ISODate, period: Period, weekStart: Weekday): PeriodRange[]` (all periods intersecting `[from, to]`, in order), `compareISO(a, b): -1 | 0 | 1`.

- [ ] **Step 1: Write failing tests** in `periods.test.ts`:
  - `addDays('2026-02-28', 1) === '2026-03-01'`; `addDays('2028-02-28', 1) === '2028-02-29'`; `addDays('2026-03-29', 1) === '2026-03-30'` (DST day); `addDays('2026-01-01', -1) === '2025-12-31'`.
  - `diffDays('2026-11-01', '2026-11-26') === 25`.
  - `dayOfWeek('2026-11-26') === 4` (Thursday).
  - `periodRangeFor('2026-11-26', 'week', 1)` → `{ start: '2026-11-23', end: '2026-11-29' }`; with weekStart `0` → `{ start: '2026-11-22', end: '2026-11-28' }`.
  - `periodRangeFor('2028-02-10', 'month', 1)` → `{ start: '2028-02-01', end: '2028-02-29' }`; `daysInRange` of it is 29; for `'2026-02-10'` it is 28.
  - `enumeratePeriods('2026-11-26', '2026-12-08', 'week', 1)` has 3 ranges starting `'2026-11-23'`, `'2026-11-30'`, `'2026-12-07'`.
  - `enumeratePeriods('2026-03-27', '2026-03-31', 'day', 1).length === 5` (spans a DST change).
- [ ] **Step 2: Run** `npx jest src/domain/engine/__tests__/periods.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `types.ts`, `constants.ts`, and `periods.ts`. Do date arithmetic via `Date.UTC(y, m - 1, d)` and `getUTC*` getters only, so the device timezone can't affect results. Write `test/factories.ts` with the signatures above (defaults: a `build_up` `minutes` `day` habit, weekStart 1, createdOn `'2026-11-01'`; a revision with `finalGoal 30, startPercent 20`).
- [ ] **Step 4: Run** the test, then again with `TZ=Europe/Lisbon` and `TZ=America/Sao_Paulo` (on Windows use `npx cross-env TZ=… npx jest …`, adding `cross-env` as a dev dependency). Expected: PASS in all three runs.
- [ ] **Step 5: Commit** `git commit -m "feat(domain): add types, constants and period math"`

### Task 3: Ladders and rounding

**Files:**
- Create: `src/domain/engine/ladder.ts`
- Test: `src/domain/engine/__tests__/ladder.test.ts`

**Interfaces:**
- Consumes: `Measure`, `Kind`, `Revision`, `ROUNDING_UNIT`, `STEP_RATIO` (Task 2).
- Produces: `roundForMeasure(value: number, measure: Measure): number`, `buildUpLadder(startTarget: number, finalGoal: number, measure: Measure): number[]` (ascending, last === finalGoal), `cutDownLadder(baseline: number, limit: number, measure: Measure): number[]` (descending, last === limit), `ladderFor(kind: Kind, measure: Measure, revision: Revision): number[]` (fixed → `[revision.target]`; build_up start = `revision.startTarget ?? (startPercent/100 × finalGoal)`).

- [ ] **Step 1: Write failing tests:**
  - `buildUpLadder(6, 30, 'minutes')` → `[6, 12, 18, 24, 30]` (spec §5.2 example).
  - `ladderFor('build_up','minutes', rev({finalGoal:30,startPercent:20}))` → `[6, 12, 18, 24, 30]`.
  - start 30%: `ladderFor(... finalGoal 30, startPercent 30)` → `[9, 15, 21, 27, 30]` (last step capped at F).
  - continuation: `buildUpLadder(30, 60, 'minutes')` → `[30, 42, 54, 60]`.
  - merge + minimum: `buildUpLadder(0.6, 3, 'count')` → `[1, 2, 3]` (0.6→1, 1.2→1 merged, 1.8→2, 2.4→2 merged, 3).
  - money: `buildUpLadder(4000, 20000, 'money')` (€40 → €200) → `[4000, 8000, 12000, 16000, 20000]`; `roundForMeasure(1430, 'money') === 1500`; `roundForMeasure(200, 'money') === 500` (minimum one unit).
  - cut down: `cutDownLadder(5, 0, 'count')` → `[4, 3, 2, 1, 0]` (spec example); `cutDownLadder(2, 0, 'count')` → `[1, 0]` (merged, and levels equal to the baseline dropped *(plan's call: a first level equal to today's amount is not a step)*); `cutDownLadder(10, 4, 'count')` → `[9, 8, 6, 5, 4]` (8.8→9, 7.6→8, 6.4→6, 5.2→5, 4).
  - fixed: `ladderFor('fixed','money', rev({target:10000}))` → `[10000]`.
- [ ] **Step 2: Run** `npx jest ladder`. Expected: FAIL.
- [ ] **Step 3: Implement** using `target_i = start + i × STEP_RATIO × F` for i = 0… while `< F`, then `F`. Round each value, apply the minimum of one rounding unit (build up only), and merge adjacent duplicates. For cut down, use `B − i × STEP_RATIO × (B − L)` for i = 1…5, round, drop values ≥ B, merge, and make sure the last value is L.
- [ ] **Step 4: Run** `npx jest ladder`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(engine): ladders and rounding"`

### Task 4: Period sums, judging, warm-up, and status windows

**Files:**
- Create: `src/domain/engine/periodResults.ts`
- Test: `src/domain/engine/__tests__/periodResults.test.ts`

**Interfaces:**
- Consumes: Task 2 types and `periods.ts`.
- Produces:
  ```ts
  export type PeriodResult = 'good' | 'miss' | 'in_progress' | 'warmup' | 'skipped';
  export function sumLogs(logs: LogEntry[], range: PeriodRange): number;
  export function judgePeriod(a: { kind: Kind; total: number; target: number; closed: boolean }): 'good' | 'miss' | 'in_progress';
  export interface StatusWindows { archived: Array<{ from: ISODate; to: ISODate | null }>; completedOn: ISODate | null; restoredOn: ISODate[] }
  export function statusWindows(decisions: Decision[]): StatusWindows;
  export function classifyPeriod(a: { range: PeriodRange; habit: Habit; windows: StatusWindows; today: ISODate }):
    'skipped' | 'warmup' | 'normal';
  ```
  Rules: build_up/fixed → good if `total ≥ target`; cut_down → good if `total ≤ target`. Not closed → `in_progress`, except cut_down with `total > target` → `miss` (spec §5.3). `classifyPeriod`: `skipped` if the range overlaps any archived window (`[from, to ?? ∞)`, where `to` is the restore date, exclusive); `warmup` if (period ≠ day and `habit.createdOn > range.start`) or a restore date falls inside the range; else `normal` (spec §5.3, §5.7). A period is `closed` when `range.end < today`.

- [ ] **Step 1: Write failing tests:**
  - `sumLogs` sums only logs whose date is within the inclusive range.
  - judging: build_up total 6 target 6 closed → `good`; total 5 → `miss`; total 3 not closed → `in_progress`; cut_down total 4 target 4 closed → `good`; total 5 not closed → `miss`; total 0 closed → `good` ("no logs = clean").
  - warm-up: weekly habit created `'2026-11-26'` (Thu): week `'2026-11-23'..'2026-11-29'` → `warmup`, next week → `normal`; a daily habit's creation day → `normal`.
  - archive: decisions archived `'2026-11-10'`, restored `'2026-11-20'` on a daily habit: day `'2026-11-15'` → `skipped`, `'2026-11-19'` → `skipped`, `'2026-11-20'` → `warmup`, `'2026-11-21'` → `normal`. A weekly habit week containing `'2026-11-10'` → `skipped`.
  - `statusWindows` with `completed` at `'2026-12-01'` → `completedOn: '2026-12-01'`; archived without restore → `to: null`.
- [ ] **Step 2: Run** `npx jest periodResults`. Expected: FAIL.
- [ ] **Step 3: Implement** to the signatures above.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(engine): period judging, warm-up and status windows"`

### Task 5: Progression reducer (levels, forgiving misses, finish, revision mapping)

**Files:**
- Create: `src/domain/engine/progression.ts`
- Test: `src/domain/engine/__tests__/progression.test.ts`

**Interfaces:**
- Consumes: `PeriodResult` (Task 4), thresholds (Task 2).
- Produces:
  ```ts
  export type LevelEvent = 'level_up' | 'level_down' | 'counter_reset' | 'finish';
  export interface ProgressState { levelIndex: number; counter: number; consecutiveMisses: number; finishReached: boolean }
  export const initialProgress: ProgressState; // all 0 / false
  export function stepProgress(s: ProgressState, result: PeriodResult, ctx: { ladderLength: number; period: Period }):
    { state: ProgressState; event: LevelEvent | null };
  export function counterGoal(levelIndex: number, ladderLength: number, period: Period): number; // LEVEL_UP or FINISH threshold
  export function mapLevelOnRevision(prevTarget: number, newLadder: number[], kind: Kind): number; // new levelIndex
  ```
  Reducer rules (spec §5.4): `good` → counter+1, misses 0; when `counter === counterGoal` → if not the last level: levelIndex+1, counter 0, event `level_up`; if the last level: `finishReached = true`, event `finish` (only the first time), counter keeps counting. `miss` → misses+1; at 2: counter 0, event `counter_reset`; at 3: levelIndex = max(0, levelIndex−1), counter 0, misses 0, event `level_down`. `in_progress`, `warmup`, `skipped` → unchanged, no event. `finishReached` is sticky. `mapLevelOnRevision`: build_up → the highest index whose target ≤ prevTarget, else 0; cut_down → the highest index whose target ≥ prevTarget (the hardest level that isn't harder than before), else 0; fixed → 0.

- [ ] **Step 1: Write failing tests** (5-level daily ladder unless stated):
  - 14 goods from initial → `levelIndex 1, counter 0`, the 14th step emits `level_up`.
  - 13 goods, 1 miss, 1 good → `levelIndex 1` (one miss changes nothing).
  - 5 goods, miss, miss → `counter 0, levelIndex 0`, the second miss emits `counter_reset`.
  - at levelIndex 2: miss ×3 → `levelIndex 1`, event `level_down`; at levelIndex 0: miss ×3 → stays 0.
  - miss ×6 at levelIndex 3 → `levelIndex 1` (drops again after another 3).
  - weekly: 4 goods → level up; monthly: 2 goods → level up.
  - final level (index 4, daily): 27 goods → `finishReached false`; the 28th → `true` with event `finish`; a 29th good → no second `finish`.
  - `warmup`/`skipped`/`in_progress` leave the state identical (`toEqual`).
  - `mapLevelOnRevision(18, [6,12,18,24,30], 'build_up') === 2`; `mapLevelOnRevision(24, [4,8,12,16,20], 'build_up') === 4` (Review Focus 4: new goal below current target → final level); `mapLevelOnRevision(3, [6,12], 'build_up') === 0`; `mapLevelOnRevision(3, [8,6,4,2,0], 'cut_down') === 2` (for cut down, "not harder" means target ≥ 3; of 8, 6, 4 the hardest is 4); `mapLevelOnRevision(9, [8,6,4,2,0], 'cut_down') === 0`.
- [ ] **Step 2: Run** `npx jest progression`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(engine): progression reducer with forgiving miss rules"`

### Task 6: Streaks and cumulative totals

**Files:**
- Create: `src/domain/engine/streak.ts`
- Test: `src/domain/engine/__tests__/streak.test.ts`

**Interfaces:**
- Produces: `interface StreakState { current: number; best: number; consecutiveMisses: number }`, `initialStreak`, `stepStreak(s: StreakState, result: PeriodResult): StreakState` (good → current+1, best = max, misses 0; miss → misses+1, and at ≥ 2 current = 0; other results unchanged), `cumulativeTotal(logs: LogEntry[], upTo: ISODate): number`, `periodsLeft(remaining: number, targetPerPeriod: number): number` (`ceil`, min 0).

- [ ] **Step 1: Write failing tests:** good ×4 → `current 4, best 4`; good ×4, miss, good → `current 5` (one miss pauses it); good ×4, miss, miss → `current 0, best 4`; `cumulativeTotal` ignores logs after `upTo`; `periodsLeft(136000, 10000) === 14` (spec "€640 of €2,000 · ~14 weeks"); `periodsLeft(-500, 10000) === 0`.
- [ ] **Step 2: Run** `npx jest streak`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(engine): streaks and cumulative totals"`

### Task 7: `evaluate()`: assembling HabitState

**Files:**
- Create: `src/domain/engine/evaluate.ts`, `src/domain/engine/index.ts`
- Test: `src/domain/engine/__tests__/evaluate.test.ts`

**Interfaces:**
- Consumes: Tasks 2–6.
- Produces:
  ```ts
  export interface PeriodSummary { range: PeriodRange; total: number; target: number; result: PeriodResult;
    levelIndex: number; event: LevelEvent | null }
  export interface CurrentPeriod { range: PeriodRange; total: number; target: number; result: PeriodResult;
    dayOfPeriod: number; daysInPeriod: number; pace: number; onPace: boolean; remaining: number }
  export interface HabitState {
    habitId: string; kind: Kind; measure: Measure; period: Period;
    ladder: number[]; levelIndex: number; currentTarget: number; startTarget: number; startedOn: ISODate;
    counter: number; counterGoal: number; consecutiveMisses: number;
    streak: { current: number; best: number };
    periods: PeriodSummary[];          // creation → today, oldest first (completed: up to completedOn)
    current: CurrentPeriod | null;     // null when completed
    lastClosedResult: PeriodResult | null;
    cumulativeTotal: number; finalTotal: number | null;
    finishReached: boolean; awaitingFinishChoice: boolean; levelUpCount: number }
  export interface EvaluateInput { habit: Habit; revisions: Revision[]; logs: LogEntry[]; decisions: Decision[]; today: ISODate }
  export function evaluate(input: EvaluateInput): HabitState;
  ```
  (The spec's `settings` argument is dropped: the only engine-relevant setting, week start, lives on the habit, per spec §4.)
  Algorithm: `evalEnd = min(today, completedOn)`. For each period from `periodRangeFor(createdOn)` to the period of `evalEnd`, pick the latest revision with `effectiveFrom ≤ range.start` (or the first revision for the first period). When the revision changes, rebuild the ladder, set `levelIndex = mapLevelOnRevision(previous currentTarget, newLadder, kind)`, keep the counter, and reset `finishReached` to false if the new ladder's last value differs from the old one. Classify → judge (`closed = range.end < today`) → `stepProgress` (build_up/cut_down) and `stepStreak` (all kinds). For fixed with `!endless && finalTotal`, `finishReached = cumulativeTotal(logs, evalEnd) ≥ finalTotal`. `pace = target × dayOfPeriod / daysInPeriod` (dayOfPeriod is 1-based and includes today); `onPace` = `total ≥ pace` for build_up/fixed, `total ≤ target` for cut_down; `remaining = max(0, target − total)` (build/fixed) or `target − total` (cut_down, "3 left"). `awaitingFinishChoice = finishReached && status === 'active'` and no `level_up_goal`/`keep_guarding` decision dated on or after the period where finish occurred. `levelUpCount` = the number of `level_up` events.

- [ ] **Step 1: Write failing tests** (use `today` explicitly in every test):
  - **Read habit journey:** created `'2026-11-01'`, F 30, start 20%, 14 daily logs of 6 → on day 15 `levelIndex 1, currentTarget 12`; 84 days of logs meeting each target in turn → `finishReached true`, `awaitingFinishChoice true` (spec "≈12 weeks").
  - **Backfill:** 13 logs of 6 with day 7 missing; `today` = day 15 → `levelIndex 0`, `counter 13`… then add the day-7 log → `levelIndex 1` (backfill corrects history).
  - **Cut down:** B 5, L 0, weekly, created on a Monday: week 1 logs total 4 → `good`; current week with 5 logs → `current.result 'miss'` before the week ends; deleting one log → `in_progress`.
  - **Pace:** fixed €100/week (`target 10000`), today Thursday with week start Monday → `dayOfPeriod 4`, `pace ≈ 5714`; logs 4000 → `onPace false`.
  - **Fixed final total:** target 10000/week, finalTotal 200000, logs summing 64000 → `cumulativeTotal 64000`, `finishReached false`; one week with 13000 → that week is `good` and the next week's target stays 10000 (no carry-over).
  - **Revision lowering the goal (Review Focus 4):** at levelIndex 3 (24 min), add a revision effective from the current period with F 20 → `currentTarget 20`, `levelIndex === ladder.length - 1`, counter unchanged.
  - **Level-up decision:** after finish, a `level_up_goal` decision plus a revision `{finalGoal: 60, startTarget: 30}` → `ladder [30,42,54,60]`, `levelIndex 0`, `finishReached false`, `awaitingFinishChoice false`.
  - **Archive pause:** daily habit with 10 goods, archived for 20 days, restored → the archived days are `skipped`, and `levelIndex`/`counter`/streak are equal to their values before archiving.
  - **Completed freeze:** completed at `'2026-12-01'`, today `'2027-01-01'` → the last period ends at `'2026-12-01'` and `current === null`.
  - **Week start other than Monday:** weekStart 0 (Sunday), logs on Sat and Sun land in different weeks.
- [ ] **Step 2: Run** `npx jest evaluate`. Expected: FAIL.
- [ ] **Step 3: Implement** `evaluate.ts` and re-export the public API from `engine/index.ts`.
- [ ] **Step 4: Run** `npx jest src/domain`. Expected: all domain tests PASS. Check coverage with `npx jest src/domain --coverage`: expect ≥ 95% lines for `src/domain/engine`.
- [ ] **Step 5: Commit** `git commit -m "feat(engine): evaluate habit state from history"`

### Task 8: Habit draft validation, preview, and the implementation intention

**Files:**
- Create: `src/domain/habitForm.ts`
- Test: `src/domain/__tests__/habitForm.test.ts`

**Interfaces:**
- Consumes: ladder + thresholds.
- Produces:
  ```ts
  export interface HabitDraft { name: string; emoji: string; why: string; identity: string;
    kind: Kind; measure: Measure; period: Period;
    finalGoal?: number; startPercent?: number;           // build_up
    baseline?: number; limit?: number;                    // cut_down
    target?: number; endless?: boolean; finalTotal?: number; // fixed
    reminder: { enabled: boolean; time: string; daysMask: number; whenWhere: string } }
  export type DraftErrorKey = 'nameRequired' | 'nameTooLong' | 'comboNotAllowed' | 'goalPositive' |
    'startPercentRange' | 'baselineAboveLimit' | 'limitNonNegative' | 'targetPositive' | 'finalTotalAboveTarget' | 'timeInvalid';
  export function validateDraft(d: HabitDraft): Partial<Record<keyof HabitDraft | 'reminder.time', DraftErrorKey>>;
  export function allowedMeasures(kind: Kind): Measure[]; // fixed: all 4; build/cut: count, minutes, money
  export function allowedPeriods(kind: Kind, measure: Measure): Period[]; // check → ['day']
  export function previewFor(d: HabitDraft): { ladder: number[]; levelUpEvery: number; estimatedWeeks: number } | null;
  export function implementationIntention(d: HabitDraft): { action: string; time: string; whenWhere: string | null } | null;
  export function draftToRevisionFields(d: HabitDraft): Omit<Revision, 'id' | 'habitId' | 'effectiveFrom' | 'startTarget'>;
  export const emptyDraft: HabitDraft; // build_up, minutes, day, startPercent 20, reminder disabled 21:00 all days
  ```
  `implementationIntention` returns `null` when the reminder is off; otherwise it returns data that the i18n key `form.intention` formats into the spec's sentence "I will read at 21:00 after dinner, on the couch." (the action is the lowercased habit name). `estimatedWeeks` = `((ladder.length − 1) × LEVEL_UP + FINISH)` periods converted to weeks (day ÷ 7, week × 1, month × 4.345), rounded; fixed without a final total → `null` preview; fixed with a total → `{ ladder: [target], levelUpEvery: 0, estimatedWeeks: periodsLeft(finalTotal, target) in weeks }`.

- [ ] **Step 1: Write failing tests:** `previewFor(read30)` → `{ ladder: [6,12,18,24,30], levelUpEvery: 14, estimatedWeeks: 12 }` (spec preview box); `allowedPeriods('fixed','check')` → `['day']`; `allowedMeasures('build_up')` excludes `'check'`; validate: empty name → `nameRequired`; `kind build_up, measure check` → `comboNotAllowed`; cut down `baseline 2, limit 2` → `baselineAboveLimit`; fixed `target 10000, finalTotal 5000` → `finalTotalAboveTarget`; `startPercent 5` → `startPercentRange`; reminder `time '25:00'` → `timeInvalid`; `implementationIntention` for "Read" at "21:00" with "after dinner, on the couch" → `{ action: 'read', time: '21:00', whenWhere: 'after dinner, on the couch' }`.
- [ ] **Step 2: Run** `npx jest habitForm`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(domain): habit draft validation and preview"`

---

## Milestone 2: Data layer

### Task 9: Drizzle schema, migrations, and repository

**Files:**
- Create: `src/data/schema.ts`, `src/data/mappers.ts`, `src/data/repository.ts`, `src/data/client.ts`, `drizzle.config.ts`, `drizzle/` (generated), `src/lib/uuid.ts`, `test/testDb.ts`
- Test: `src/data/__tests__/repository.test.ts` (header `/** @jest-environment node */`)

**Interfaces:**
- Consumes: domain types (Task 2).
- Produces:
  - Tables (`schema.ts`, snake_case columns): `habits` (id text pk, name, emoji, kind, measure, period, week_start int, why, identity, created_on, status, sort_order), `habit_revisions` (id pk, habit_id fk → habits on delete cascade, effective_from, final_goal, start_percent, start_target, baseline, limit_value, target, final_total, endless int boolean), `reminders` (habit_id pk fk cascade, enabled, time, days_mask, when_where), `logs` (id pk, habit_id fk cascade, date, value int, created_at; index on (habit_id, date)), `decisions` (id pk, habit_id fk cascade, type, at, payload text JSON), `settings` (key pk, value text JSON).
  - `export type Db = BaseSQLiteDatabase<'sync', unknown, typeof schema>;`
  - ```ts
    export interface HabitBundle { habit: Habit; revisions: Revision[]; logs: LogEntry[]; decisions: Decision[]; reminder: Reminder | null }
    export interface Repository {
      loadAll(): HabitBundle[];
      createHabit(habit: Habit, revision: Revision, reminder: Reminder | null): void;
      updateHabitMeta(id: string, patch: Partial<Pick<Habit, 'name' | 'emoji' | 'why' | 'identity' | 'status' | 'sortOrder'>>): void;
      addRevision(revision: Revision): void;          // replaces an existing revision with the same habitId+effectiveFrom
      upsertReminder(reminder: Reminder): void;
      deleteHabit(id: string): void;
      addLog(log: LogEntry): void; updateLog(id: string, value: number): void; deleteLog(id: string): void;
      addDecision(decision: Decision): void;
      getSetting<T>(key: string): T | undefined; setSetting<T>(key: string, value: T): void;
      transaction<T>(fn: () => T): T }
    export function createRepository(db: Db): Repository;
    ```
  - `client.ts`: `export const db: Db` (from `openDatabaseSync('bad-habits.db', { enableChangeListener: false })` with `PRAGMA foreign_keys = ON`) and `export function useDbMigrations(): { success: boolean; error?: Error }` (wraps `useMigrations` from `drizzle-orm/expo-sqlite/migrator` with `drizzle/migrations.js`).
  - `test/testDb.ts`: `createTestDb(): Db` using `better-sqlite3` `:memory:` + `drizzle-orm/better-sqlite3` + `migrate(db, { migrationsFolder: 'drizzle' })`.
  - `uuid(): string` via `expo-crypto` `randomUUID` (in tests, mock it with Node `crypto.randomUUID`).

- [ ] **Step 1: Write `schema.ts` and `drizzle.config.ts`** (`dialect: 'sqlite'`, `driver: 'expo'`, `schema: './src/data/schema.ts'`, `out: './drizzle'`). Run `npm run db:generate`. Expected: `drizzle/0000_*.sql` and `drizzle/migrations.js` are created.
- [ ] **Step 2: Write failing repository tests:** create → `loadAll()` returns one bundle that deep-equals the inputs (booleans and JSON round-trip); `addLog` ×2 on the same date → both returned; `deleteHabit` cascades to logs/revisions/decisions/reminder; `addRevision` with the same `effectiveFrom` replaces the earlier one; `setSetting('currency','EUR')` → `getSetting('currency') === 'EUR'`; `transaction` rolls back when the callback throws.
- [ ] **Step 3: Run** `npx jest src/data`. Expected: FAIL.
- [ ] **Step 4: Implement** `mappers.ts` (row ⇄ domain, `endless`/`enabled` int ⇄ boolean, payload/value JSON) and `repository.ts`.
- [ ] **Step 5: Run** `npx jest src/data`. Expected: PASS. If `better-sqlite3` fails to install on Windows, run `npm rebuild better-sqlite3` (prebuilt binaries exist for Node 22 win-x64). CI runs on Linux.
- [ ] **Step 6: Commit** `git commit -m "feat(data): drizzle schema, migrations and repository"`

---

## Milestone 3: App state, i18n, theme, and UI primitives

### Task 10: Zustand store, selectors, and day rollover

**Files:**
- Create: `src/lib/clock.ts`, `src/state/store.ts`, `src/state/selectors.ts`, `src/state/acknowledgements.ts`, `src/state/useDayRollover.ts`, `test/fakeRepository.ts`
- Test: `src/state/__tests__/store.test.ts`, `src/state/__tests__/useDayRollover.test.tsx`

**Interfaces:**
- Consumes: `Repository`, `HabitBundle` (Task 9); `evaluate`, `HabitState` (Task 7); `HabitDraft`, `draftToRevisionFields` (Task 8).
- Produces:
  ```ts
  // clock.ts
  export interface Clock { now(): Date }
  export const systemClock: Clock;
  export function todayISO(now: Date): ISODate;           // local calendar date
  export function msUntilNextMidnight(now: Date): number;
  // store.ts
  export interface AppSettings { currency: 'EUR' | 'USD' | 'GBP' | 'BRL'; weekStart: Weekday;
    theme: 'system' | 'light' | 'dark'; eveningCheck: { enabled: boolean; time: string } }
  export const defaultSettings: AppSettings; // EUR, 1, 'system', { enabled: true, time: '21:30' }
  export interface AppState {
    ready: boolean; today: ISODate; bundles: Record<string, HabitBundle>; settings: AppSettings;
    init(): void; refreshToday(): void;
    createHabit(draft: HabitDraft): string;                       // returns habit id
    updateHabit(id: string, draft: HabitDraft): void;             // meta + revision effective from current period start
    logEntry(habitId: string, value: number, date?: ISODate): LogEntry;
    editLog(habitId: string, logId: string, value: number): void;
    deleteLog(habitId: string, logId: string): LogEntry;          // returns the removed entry for Undo
    restoreLog(entry: LogEntry): void;
    chooseLevelUp(habitId: string, newFinalGoalOrTotal: number): void; // decision + revision {startTarget: currentTarget}
    keepGuarding(habitId: string): void; complete(habitId: string): void;
    archive(habitId: string): void; restore(habitId: string): void; deleteHabit(habitId: string): void;
    restartDraft(habitId: string): HabitDraft;                     // prefilled draft for Restart
    setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void;
    acknowledge(habitId: string, ack: Acknowledgement): void }
  export function createAppStore(repo: Repository, clock: Clock): StoreApi<AppState>;
  export function StoreProvider(p: { store: StoreApi<AppState>; children: ReactNode }): JSX.Element;
  export function useAppStore<T>(selector: (s: AppState) => T): T;
  // selectors.ts
  export function selectHabitState(s: AppState, habitId: string): HabitState;   // memoized per (bundle ref, today)
  export interface HomeSections { day: string[]; week: string[]; month: string[] } // active habit ids by sortOrder
  export function selectHomeSections(s: AppState): HomeSections;
  export function selectCompleted(s: AppState): string[]; export function selectArchived(s: AppState): string[];
  // acknowledgements.ts
  export interface Acknowledgement { levelUpsSeen: number; finishSeen: boolean }
  export function getAck(s: AppState, habitId: string): Acknowledgement;      // settings key `ack.<habitId>`
  // useDayRollover.ts
  export function useDayRollover(): void; // AppState 'active' → refreshToday; setTimeout(msUntilNextMidnight) → refreshToday, rescheduled
  ```
  Every write goes through `repo` first, then replaces only the affected bundle object (new reference), which is what invalidates the selector memo. New habits get `weekStart` from `settings.weekStart` (spec §4). `logEntry` for a date before `createdOn` or after `today` throws `RangeError`.

- [ ] **Step 1: Write `test/fakeRepository.ts`:** an in-memory `Repository` implementation (arrays plus a settings map).
- [ ] **Step 2: Write failing store tests** with a controllable clock:
  - `createHabit(read30)` → `selectHomeSections().day` contains the id, and the habit's `weekStart` equals `settings.weekStart` at creation; changing `weekStart` later leaves it unchanged.
  - `logEntry(id, 6)` → `selectHabitState(...).current.total === 6`; `deleteLog` returns the entry, and `restoreLog` brings the total back to 6.
  - `logEntry(id, 6, '2026-10-01')` (before creation) throws `RangeError`.
  - **Rollover (Review Focus 1):** clock at `2026-11-26T23:59`, log 6 (target met) → advance the clock to `2026-11-27T00:01`, `refreshToday()` → `today === '2026-11-27'`, `current.total === 0`, and the 11-26 period shows `good`.
  - `selectHabitState` returns the same object reference for unchanged inputs (memo), and a new one after `logEntry`.
  - `chooseLevelUp(id, 60)` on a finished Read habit → `ladder[0] === 30` and `awaitingFinishChoice false`.
  - `archive` removes the habit from home sections and adds it to `selectArchived`; `restore` reverses it.
- [ ] **Step 3: Write a failing hook test** `useDayRollover.test.tsx`: with jest fake timers, render a component using the hook inside `StoreProvider`; advance timers by `msUntilNextMidnight` → `refreshToday` was called (spy); emitting an `AppState` `change` to `'active'` also calls it.
- [ ] **Step 4: Run** `npx jest src/state`. Expected: FAIL.
- [ ] **Step 5: Implement** using the `zustand/vanilla` `createStore` + `useStore` with context. Settings are loaded from the repo under keys `settings.<name>`.
- [ ] **Step 6: Run** `npx jest src/state`. Expected: PASS.
- [ ] **Step 7: Commit** `git commit -m "feat(state): zustand store, selectors and day rollover"`

### Task 11: i18n and amount formatting

**Files:**
- Create: `src/i18n/index.ts`, `src/i18n/en.ts`, `src/i18n/i18next.d.ts`, `src/lib/format.ts`
- Test: `src/lib/__tests__/format.test.ts`, `src/i18n/__tests__/en.test.ts`

**Interfaces:**
- Produces: `initI18n(): void` (i18next + react-i18next, `lng: 'en'`, `fallbackLng: 'en'`, resources `{ en }`, `interpolation.escapeValue: false`); `en` as a nested `const` object, typed through `i18next.d.ts` so `t('home.title')` is type-checked. Namespaces: `tabs`, `home`, `card`, `detail`, `form`, `moments`, `completed`, `settings`, `notifications`, `common`, `errors` (one key per `DraftErrorKey`).
  - Required exact copy (MASTER §7, spec §8.6): `moments.afterMiss` = "Missed yesterday. Today keeps your streak alive.", `moments.counterReset` = "Fresh start on this level. One good day gets you going.", `moments.levelDrop` = "Stepping back to {{target}} for now. Small steps still count.", `notifications.eveningCheck_one` = "{{count}} habit left today.", `notifications.eveningCheck_other` = "{{count}} habits left today.", `form.readOnly` = "To change this, create a new habit.", `form.intention` = "I will {{action}} at {{time}}{{whenWhere}}." (`whenWhere` is prefixed with a single space when present, giving "I will read at 21:00 after dinner, on the couch."), `moments.finishTitle` = "You did it!", `moments.levelUpTitle` = "Level {{level}}: {{target}} a day" *(the "a day" suffix is per-period: add `_week`/`_month` variants)*, `home.finishBanner` = "Goal reached. Choose what's next."
  - `format.ts`: `formatAmount(value: number, measure: Measure, currency: AppSettings['currency'], locale = 'en'): string` (money: cents → `Intl.NumberFormat` currency with 0 decimals when whole, else 2; minutes → "6 min"; count/check → "3"); `parseAmountInput(text: string, measure: Measure): number | null`.

- [ ] **Step 1: Write failing tests:**
  - `formatAmount(1429, 'money', 'EUR')` → `'€14.29'`; `formatAmount(10000, 'money', 'EUR')` → `'€100'`; `formatAmount(6, 'minutes', 'EUR')` → `'6 min'`.
  - **Review Focus 3:** `parseAmountInput('12,50','money') === 1250`; `('12.50') === 1250`; `(' 12 ') === 1200`; `('1.234,50') === 123450`; `('0') === null`; `('-3') === null`; `('') === null`; `('abc') === null`; `('12,555','money') === 1256` (rounded to cents); `('7.5','minutes') === null` (whole minutes only); `('3','count') === 3`.
  - `en.test.ts`: every `DraftErrorKey` has an `errors.*` key; no value under `moments.after*`, `notifications.*`, or `errors.*` contains `!` (anti-shaming copy rule).
- [ ] **Step 2: Run** `npx jest src/lib src/i18n`. Expected: FAIL.
- [ ] **Step 3: Implement.** Separator rule: if both `,` and `.` appear, the last one is the decimal separator; a single `,` is decimal.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: i18n setup and amount formatting"`

### Task 12: Calm journal theme: tokens, light/dark, typography, fonts

**Files:**
- Create: `src/theme/tokens.ts`, `src/theme/ThemeProvider.tsx`, `src/theme/fonts.ts`, `src/ui/Text.tsx`, `src/ui/Screen.tsx`
- Test: `src/theme/__tests__/tokens.test.ts`, `src/ui/__tests__/Text.test.tsx`

**Interfaces:**
- Consumes: `design-system/bad-habits/tokens.json` (imported via `resolveJsonModule`); `AppSettings.theme` (Task 10).
- Produces:
  ```ts
  export type ColorToken = 'bg'|'surface'|'surfaceSunken'|'border'|'ink'|'inkMuted'|'primary'|'onPrimary'|'primarySoft'|'track'|'behind'|'behindText'|'miss'|'danger'|'scrim';
  export type Palette = Record<ColorToken, string>;
  export const palettes: { light: Palette; dark: Palette };
  export type TypeVariant = 'display'|'title'|'heading'|'why'|'body'|'label'|'overline'|'caption';
  export const typography: Record<TypeVariant, TextStyle>; // px → number, fontFamily resolved via fonts.ts
  export const space: Record<'xs'|'sm'|'md'|'lg'|'xl'|'2xl'|'3xl'|'4xl', number>;
  export const radius: Record<'sm'|'md'|'lg'|'pill', number>;
  export const size: Record<'touchMin'|'quickLog'|'icon'|'progressBar'|'paceTickW'|'paceTickH'|'calendarCellMin', number>;
  export const duration: Record<'fast'|'log'|'sheetEnter'|'sheetExit'|'reducedCrossfade', number>; // ms numbers
  export interface Theme { scheme: 'light'|'dark'; colors: Palette; typography: typeof typography; space; radius; size; duration }
  export function ThemeProvider(p: { children: ReactNode }): JSX.Element; // reads settings.theme + useColorScheme()
  export function useTheme(): Theme;
  // fonts.ts
  export function loraFamily(weight: 400|500|600, italic: boolean): string; // 'Lora_600SemiBold' etc.
  export function useAppFonts(): boolean;   // useFonts with Lora_400Regular, Lora_400Regular_Italic, Lora_500Medium, Lora_600SemiBold
  // Text.tsx
  export function Text(p: TextProps & { variant?: TypeVariant; color?: ColorToken; numeric?: boolean }): JSX.Element;
  // Screen.tsx: SafeAreaView edges top/left/right, bg token, horizontal padding space.xl, optional scroll
  export function Screen(p: { children: ReactNode; scroll?: boolean; testID?: string }): JSX.Element;
  ```
  `Text`: default variant `body`, color `ink`; `numeric` adds `fontVariant: ['tabular-nums']`; `allowFontScaling` stays on; `maxFontSizeMultiplier` is left to callers (cards pass 1.6). Serif families only for display/title/heading/why (MASTER §2). `System` → leave `fontFamily` undefined.

- [ ] **Step 1: Write failing tests:** `palettes.light.bg === '#F6F1E7'`, `palettes.dark.primary === '#8FB998'`; every `ColorToken` exists in both palettes; `typography.overline` → `{ fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' }` and no `fontFamily`; `typography.why.fontFamily === 'Lora_400Regular_Italic'`; `space.lg === 16`; `duration.reducedCrossfade === 120`. In `Text.test.tsx`: rendering `<Text numeric>12</Text>` under a forced-dark ThemeProvider gives a style containing `color: '#EDE7DA'` and `fontVariant: ['tabular-nums']`.
- [ ] **Step 2: Run** `npx jest src/theme src/ui`. Expected: FAIL.
- [ ] **Step 3: Implement.** Parse `'16px'` → 16 and `'150ms'` → 150 in `tokens.ts`; never copy hex values by hand.
- [ ] **Step 4: Run.** Expected: PASS. Also run `python design-system/bad-habits/contrast.py`. Expected: exit 0.
- [ ] **Step 5: Commit** `git commit -m "feat(theme): calm journal tokens, light/dark and typography"`

### Task 13: UI primitives, motion, and haptics (+ dev gallery)

**Files:**
- Create: `src/ui/Touchable.tsx`, `src/ui/Button.tsx`, `src/ui/Card.tsx`, `src/ui/SectionHeader.tsx`, `src/ui/ProgressBar.tsx`, `src/ui/QuickLogButton.tsx`, `src/ui/SegmentedControl.tsx`, `src/ui/Field.tsx`, `src/ui/TextField.tsx`, `src/ui/Sheet.tsx`, `src/ui/Snackbar.tsx`, `src/ui/motion.ts`, `src/lib/feedback.ts`, `app/dev/gallery.tsx`, `test/renderWithProviders.tsx`
- Test: `src/ui/__tests__/ProgressBar.test.tsx`, `src/ui/__tests__/QuickLogButton.test.tsx`, `src/ui/__tests__/SegmentedControl.test.tsx`, `src/ui/__tests__/Field.test.tsx`, `src/ui/__tests__/Snackbar.test.tsx`

**Interfaces:**
- Consumes: `useTheme` (Task 12), i18n (Task 11).
- Produces:
  - `feedback.ts`: `hapticLight(): void` (`impactAsync(Light)`), `hapticSuccess(): void` (`notificationAsync(Success)`); both swallow errors.
  - `motion.ts`: `useMotion(): { reduced: boolean; enter: number; exit: number; log: number }` (reduced → all values = `duration.reducedCrossfade`) using Reanimated `useReducedMotion()`.
  - `Touchable(p: PressableProps & { minSize?: number })`: `minWidth/minHeight = size.touchMin`, `android_ripple: { color: colors.primarySoft }`, iOS pressed opacity 0.7, `hitSlop` 8 when visually smaller.
  - `Button(p: { label: string; onPress(): void; tone?: 'primary'|'secondary'|'danger'; disabled?: boolean; testID?: string })`.
  - `Card(p: { children; onPress?(): void; accessibilityLabel?: string; testID?: string })`: `surface` + 1dp `border` + `radius.md` + `space.lg` padding, flat.
  - `SectionHeader(p: { title: string; trailing?: string })`: `overline`, `inkMuted`.
  - `ProgressBar(p: { value: number; max: number; pace?: number; tone: 'onPace'|'behind'|'over'; accessibilityLabel: string; testID?: string })`: track `track`, height `size.progressBar`, `radius.pill`; fill `primary` / `behind` / `miss`; animated with `transform: scaleX` from the left (origin trick: translateX), duration `useMotion().log`; pace tick `size.paceTickW × size.paceTickH`, `ink` at 0.6 opacity, positioned at `pace / max`; `accessibilityRole="progressbar"`, `accessibilityValue={{ min: 0, max, now: value }}`.
  - `QuickLogButton(p: { glyph: 'check'|'plusOne'|'plusAmount'; done: boolean; onPress(): void; accessibilityLabel: string; testID?: string })`: 48dp circle; `primarySoft` bg + `primary` glyph, or `primary` bg + `onPrimary` ✓ when done; scale 0.92 → 1 spring on press; calls `hapticLight()`. Glyphs: Lucide `Check`, text "+1", Lucide `Plus` + currency symbol.
  - `SegmentedControl<T extends string>(p: { options: Array<{ value: T; label: string }>; value: T; onChange(v: T): void; readOnly?: boolean; accessibilityLabel: string })`: `surfaceSunken` track, each item ≥ 48dp tall, `accessibilityRole="radio"` + `accessibilityState.checked`; when `readOnly`, shows the selected label with a Lucide `Lock` and caption `form.readOnly`.
  - `Field(p: { label: string; error?: string; helper?: string; children })`: visible label above, error below in `behindText` *(kind, not danger, per MASTER §8)*. `TextField(p: TextInputProps & { label; error? })`: body 16, `surface` bg, 1dp border, `radius.sm`, min height 48.
  - `Sheet(p: { open: boolean; onClose(): void; title?: string; children })`: `@gorhom/bottom-sheet` `BottomSheetModal` with `radius.lg` top corners, drag handle, `scrim` backdrop, elevation per MASTER §3, safe-area bottom inset.
  - `Snackbar(p: { message: string; actionLabel?: string; onAction?(): void; visible: boolean; onHide(): void; durationMs?: number })`: default 5000ms, above the tab bar.
  - `renderWithProviders(ui, opts?: { store?: StoreApi<AppState>; scheme?: 'light'|'dark' })` wraps SafeAreaProvider (initialMetrics mocked), GestureHandlerRootView, BottomSheetModalProvider, StoreProvider (fake repo default), ThemeProvider, and I18nextProvider.
  - `app/dev/gallery.tsx`: renders every primitive in its states, with a light/dark toggle; it redirects to `/` when `!__DEV__`.

- [ ] **Step 1: Write failing tests:**
  - ProgressBar: `getByRole('progressbar')` has `accessibilityValue` `{min:0,max:3,now:1}`; tone `behind` → fill backgroundColor `palettes.light.behind`; with `pace` there is an element with testID `pace-tick`; without it there is none.
  - QuickLogButton: pressing calls `onPress` and `hapticLight` (mocked `expo-haptics.impactAsync` called once); the flattened style has `width >= 48 && height >= 48`; `done` → `accessibilityState.selected` true and the Check icon is rendered.
  - SegmentedControl: pressing "week" calls `onChange('week')`; `readOnly` renders the text "To change this, create a new habit." and pressing does nothing.
  - Field: renders the label text and the error text when given.
  - Snackbar: with fake timers, `onHide` is called after 5000ms; pressing "Undo" calls `onAction`.
- [ ] **Step 2: Run** `npx jest src/ui`. Expected: FAIL.
- [ ] **Step 3: Implement** the primitives and the gallery. Use only theme tokens (grep check in Step 5).
- [ ] **Step 4: Run** `npx jest src/ui`. Expected: PASS.
- [ ] **Step 5: Token audit:** `npx eslint src/ui src/features` must pass, and `git grep -nE "#[0-9A-Fa-f]{3,8}\b|fontSize: *[0-9]" -- src/ui src/features` must return nothing (no raw hex or ad-hoc font sizes; MASTER §8).
- [ ] **Step 6: Visual verification (Pixel, Expo Go):** open `badhabits:///dev/gallery` (or navigate to `/dev/gallery`). In **light and dark**, check: paper background (not pure white/black); card hairline border with no shadow; progress bar 8dp tall, pill-shaped, with the pace tick visible; amber shown for "behind"; quick-log button is a 48dp circle with a ripple on press and a light haptic; segmented read-only state shows the lock and caption; sheet has rounded top corners and sits above the gesture bar. Turn on Android **Remove animations** (Accessibility): the button and bar jump to their final state. Set font size to largest: nothing clips. Take screenshots into `docs/screenshots/m3-gallery-light.png` and `-dark.png`.
- [ ] **Step 7: Commit** `git commit -m "feat(ui): token-driven primitives, motion and haptics"`

---

## Milestone 4: Screens

Each screen task ends with a visual verification on the Pixel in **both themes**, ticking MASTER §9's pre-delivery checklist, with screenshots committed under `docs/screenshots/`.

### Task 14: App shell: providers, migrations, navigation

**Files:**
- Modify: `app/_layout.tsx`; Delete: `app/index.tsx` (placeholder)
- Create: `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, `app/(tabs)/completed.tsx`, `app/(tabs)/settings.tsx`, `app/habit/new.tsx`, `app/habit/[id]/index.tsx`, `app/habit/[id]/edit.tsx`, `app/habit/[id]/finish.tsx`
- Test: `app/__tests__/navigation.test.tsx`

**Interfaces:**
- Consumes: `db`, `useDbMigrations` (Task 9), `createRepository`, `createAppStore`, `StoreProvider`, `useDayRollover` (Task 10), `initI18n` (Task 11), `ThemeProvider`, `useAppFonts` (Task 12).
- Produces: routes `/` (Home), `/completed`, `/settings`, `/habit/new` (modal), `/habit/[id]`, `/habit/[id]/edit` (modal), `/habit/[id]/finish` (modal). Each route file just renders its feature screen (temporary `Screen` + title until Tasks 15–21). Root: `SplashScreen.preventAutoHideAsync()`; hide once fonts are loaded **and** migrations succeed **and** `store.init()` has run. A migration error renders a plain error screen with the message (no blank screen, MASTER §4). Tabs: labels from `tabs.*`; icons Lucide `ListChecks`, `Award`, `Settings`, 24dp / 1.75 stroke; active tint `primary`, inactive `inkMuted`; tab bar bg `surface` with a top `border` hairline.

- [ ] **Step 1: Write a failing test** using `renderRouter` from `expo-router/testing-library` with the route files and a fake-repo store: the initial route shows the tab labels "Habits", "Completed", "Settings"; pressing "Completed" changes the pathname to `/completed`; `router.push('/habit/new')` renders the create screen title.
- [ ] **Step 2: Run** `npx jest app`. Expected: FAIL.
- [ ] **Step 3: Implement.** Create the store once in `_layout` (`useMemo`) with `createRepository(db)` and `systemClock`, and call `useDayRollover()` inside the provider tree.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Visual verification (Pixel):** cold start shows the splash, then the tabs, with no flash of a fallback font; the tab bar sits above the gesture bar; switching system dark mode recolors immediately.
- [ ] **Step 6: Commit** `git commit -m "feat(app): navigation shell, providers and migrations"`

### Task 15: Home screen

**Files:**
- Create: `src/features/home/homeModel.ts`, `src/features/home/HabitCard.tsx`, `src/features/home/HomeScreen.tsx`, `src/features/logging/useLogAction.ts`, `src/features/logging/AmountSheet.tsx`
- Modify: `app/(tabs)/index.tsx`
- Test: `src/features/home/__tests__/homeModel.test.ts`, `src/features/home/__tests__/HomeScreen.test.tsx`, `src/features/logging/__tests__/AmountSheet.test.tsx`

**Interfaces:**
- Consumes: `selectHomeSections`, `selectHabitState`, store actions (Task 10); `formatAmount`, `parseAmountInput` (Task 11); UI primitives (Task 13).
- Produces:
  ```ts
  export interface CardModel { id: string; title: string; emoji: string;
    glyph: 'check'|'plusOne'|'plusAmount'; done: boolean;
    bar: { value: number; max: number; pace?: number; tone: 'onPace'|'behind'|'over' };
    statusText: string; levelTag: string; a11yLogLabel: string; finishBanner: boolean }
  export function toCardModel(h: Habit, s: HabitState, t: TFunction, currency: AppSettings['currency']): CardModel;
  export function useLogAction(habitId: string): { quickLog(): void; openAmount(): void; sheet: ReactNode };
  export function AmountSheet(p: { open: boolean; measure: Measure; currency; onSubmit(value: number): void; onClose(): void }): JSX.Element;
  ```
  Card text (spec §8.1 / MASTER §5): status "6 / 6 min", "1 / 3 · on pace 2", "1 / max 4 · 3 left", "€50 / €200 · on pace €173"; level tag "20% of 30 min" (build up, percent of F), "3 of 5 / wk", "4 → 0" (cut down: current → limit), "€640 of €2,000" (fixed with total), none (endless fixed: show streak "streak 6"). The pace tick is shown only for build_up/fixed with period ≠ day. Glyph: `check` for check/minutes daily, `plusOne` for count, `plusAmount` for money and for minutes outside daily (opens the AmountSheet). The a11y label is exact: "Log 1 for Gym. 1 of 3 this week." Quick log on a `check` that is already done does nothing *(untoggling happens in the Detail day sheet)*. Cut-down `+1` shows a Snackbar with `moments.slip` plus the habit's *why* when set (spec §8.6). Section headers: "TODAY" + "1/1 done", "THIS WEEK" + "ends Sun", "THIS MONTH" + "ends Nov 30". Empty state: `home.empty` text and a Button to `/habit/new`. Header: `display` "My habits", the date in `caption`, and an add Touchable (Lucide `Plus`) to `/habit/new`. Cards are `React.memo`; the list is a `SectionList` with `keyExtractor = id`.

- [ ] **Step 1: Write failing `homeModel` tests** with `evaluate` outputs from factories: Read (6/6, daily) → `statusText '6 / 6 min'`, `levelTag '20% of 30 min'`, `done true`, no pace; Gym (weekly count, target 3, 1 logged, Thursday) → `'1 / 3 · on pace 2'`, tone `behind`, pace ≈ 1.71, `a11yLogLabel 'Log 1 for Gym. 1 of 3 this week.'`; Drinks (cut down, max 4, 1 logged) → `'1 / max 4 · 3 left'`, tone `onPace`; 5 logged → tone `over`; Save (money, monthly 20000, 5000 logged, day 26 of 30) → contains `'€50 / €200'`; finished habit → `finishBanner true`.
- [ ] **Step 2: Write failing screen tests** (`renderWithProviders` + a seeded fake repo): the three section headers render in order; pressing Gym's "+1" (by its a11y label) changes its text to "2 / 3"; pressing Save's button opens the AmountSheet, typing "12,50" and submitting logs 1250 cents; the empty repo shows the empty state; pressing a card navigates to `/habit/<id>` (mock `expo-router` `useRouter`).
- [ ] **Step 3: Write a failing AmountSheet test:** "abc" → shows `errors.amountInvalid` and does not call `onSubmit`; "0" → same; "7" on minutes → `onSubmit(7)`.
- [ ] **Step 4: Run** `npx jest src/features/home src/features/logging`. Expected: FAIL.
- [ ] **Step 5: Implement.**
- [ ] **Step 6: Run.** Expected: PASS.
- [ ] **Step 7: Visual verification (Pixel, both themes):** seed four habits (Read, Gym, Drinks, Save) via the app or a `__DEV__` seed button in the gallery. Compare against the spec §8.1 sketch: sections with end labels; bar green on pace and amber behind, with the tick visible on weekly/monthly; level tag on the right in `inkMuted`; *why* **not** shown; quick log animates, the haptic fires, and the numbers update with no width jitter (tabular nums); TalkBack reads "Log 1 for Gym. 1 of 3 this week."; targets ≥ 48dp, checked by thumb; font scale 1.3× doesn't clip. Screenshots `docs/screenshots/home-light.png`, `home-dark.png`.
- [ ] **Step 8: Commit** `git commit -m "feat(home): habit list with quick logging"`

### Task 16: Create / Edit form with live preview

**Files:**
- Create: `src/features/habitForm/useHabitForm.ts`, `src/features/habitForm/KindFields.tsx`, `src/features/habitForm/ReminderFields.tsx`, `src/features/habitForm/PreviewBox.tsx`, `src/features/habitForm/HabitFormScreen.tsx`
- Modify: `app/habit/new.tsx`, `app/habit/[id]/edit.tsx`
- Test: `src/features/habitForm/__tests__/HabitFormScreen.test.tsx`

**Interfaces:**
- Consumes: `HabitDraft`, `emptyDraft`, `validateDraft`, `allowedMeasures`, `allowedPeriods`, `previewFor`, `implementationIntention` (Task 8); `createHabit`, `updateHabit`, `archive`, `deleteHabit`, `restartDraft` (Task 10); primitives (Task 13).
- Produces: `HabitFormScreen(p: { mode: 'create' } | { mode: 'edit'; habitId: string } | { mode: 'restart'; fromHabitId: string })`; `useHabitForm(initial: HabitDraft): { draft; set<K extends keyof HabitDraft>(k: K, v: HabitDraft[K]): void; errors; touched; blur(k): void; submitAttempt(): boolean }`.
  Layout follows spec §8.3 top to bottom: Name (TextField + emoji picker as a simple emoji TextField of max 2 graphemes *(plan's call)*), Why (multiline, helper text "Why does this matter to you?"), Kind, Measure, Period (segmented; options filtered by `allowedMeasures`/`allowedPeriods`, and switching kind resets an invalid measure/period), kind fields (Build up: Final goal + Start-at slider 10–100 step 10 showing "20% → 6 min/day"; Cut down: Current amount + Limit; Fixed: Target + segmented Endless/Until + Final total), Identity, Reminder (Yes/No, time, M–S day toggles each 48dp, when/where, and the intention sentence in `why` style), then the PreviewBox (`surfaceSunken`, `radius.md`: "6 → 12 → 18 → 24 → 30 min/day" and "Level up every 14 good days · ~12 weeks"). Header: Cancel / title / Save (Save disabled until valid; errors appear on blur or on a submit attempt, under the field). Money inputs use `parseAmountInput`. Edit mode: kind/measure/period are `readOnly` segmented controls; the bottom has Archive (secondary) and Delete (danger Button → a confirm `Alert` with "Delete" destructive); Save calls `updateHabit`. Restart mode pre-fills from `restartDraft`. Use the slider from `@react-native-community/slider` (`npx expo install`).

- [ ] **Step 1: Write failing tests:** filling Name "Read", leaving the default kind and setting Final goal "30" → the preview shows "6 → 12 → 18 → 24 → 30 min/day" and "~12 weeks"; selecting kind "Fixed" + measure "Yes/No" → the period options show only "Day"; clearing Name then blurring → "Give your habit a name." (`errors.nameRequired`) appears under the Name field; with the reminder on, time "21:00", and when/where "after dinner, on the couch" → the text "I will read at 21:00 after dinner, on the couch." is rendered; Save → `createHabit` was called with a draft whose `finalGoal === 30`; edit mode → the kind control shows "To change this, create a new habit." and no editable kind radio; Delete → `Alert.alert` was called (spy), and confirming calls `deleteHabit`.
- [ ] **Step 2: Run** `npx jest src/features/habitForm`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Visual verification (Pixel, both themes):** create one habit of each kind. Check: labels are visible above every input (no placeholder-only); kind-specific fields swap without layout jumps; the preview updates live; read-only fields in edit mode show the lock plus caption, not grey controls; the keyboard doesn't cover the focused input (KeyboardAvoidingView / scroll to input); the Save bar sits above the gesture area; Delete is the only red element. Screenshots `docs/screenshots/form-*.png`.
- [ ] **Step 6: Commit** `git commit -m "feat(form): create and edit habit with live preview"`

### Task 17: Habit detail: why, journey, next level, period, calendar, streaks

**Files:**
- Create: `src/features/detail/calendarModel.ts`, `src/features/detail/Staircase.tsx`, `src/features/detail/NextLevelMeter.tsx`, `src/features/detail/PeriodBox.tsx`, `src/features/detail/Calendar.tsx`, `src/features/detail/StreakRow.tsx`, `src/features/detail/DetailScreen.tsx`
- Modify: `app/habit/[id]/index.tsx`
- Test: `src/features/detail/__tests__/calendarModel.test.ts`, `src/features/detail/__tests__/DetailScreen.test.tsx`

**Interfaces:**
- Consumes: `selectHabitState` (Task 10), `useLogAction` (Task 15), primitives.
- Produces:
  ```ts
  export type DayCellState = 'hit'|'miss'|'levelUp'|'muted'|'future'|'empty';
  export interface DayCell { date: ISODate | null; label: string; state: DayCellState; isToday: boolean; hasLogs: boolean; tappable: boolean }
  export interface CalendarMonth { year: number; month: number; weeks: Array<{ cells: DayCell[]; rowResult?: 'good'|'miss'|null }>; monthResult?: 'good'|'miss'|null }
  export function buildCalendarMonth(a: { year: number; month: number; habit: Habit; state: HabitState; logs: LogEntry[]; today: ISODate; weekStart: Weekday }): CalendarMonth;
  export function DetailScreen(p: { habitId: string; readOnly?: boolean }): JSX.Element;
  ```
  For daily habits, a cell's state comes from its `PeriodSummary` (good → `hit`, with `levelUp` when the event is `level_up`; miss → `miss`; warmup/skipped/before creation → `muted`). Weekly/monthly cells show `hasLogs` dots, and the row or month result comes from the period summary. Cells after today are `future` and not tappable (MASTER §5 table). The calendar grid columns start on the habit's `weekStart`.
  Screen order (spec §8.2): header (back, `title` name, Edit → `/habit/[id]/edit`, hidden when `readOnly`); *why* in `why` style + identity; Staircase (steps rise left to right for build up and descend for cut down; past `primary`, current `primary` + 2dp `ink` outline + "You are here", future `track`; labels in `caption`; "Started Nov 5 · level 2 of 5"; fixed habits: an overall-progress ProgressBar "€640 of €2,000 · ~14 weeks left" or the endless streak); NextLevelMeter (one dot per `counterGoal`, wrapping after 14, filled `primary`, empty `track` ring, caption "1 miss allowed" when `consecutiveMisses === 0` and "Fresh start on this level…" after a reset; `accessibilityLabel` "4 of 14 good days toward the next level"); a kind note when `lastClosedResult === 'miss'` (`moments.afterMiss` + the *why*); PeriodBox (current ProgressBar + log button); Calendar (month title, Lucide `ChevronLeft/Right` buttons as 48dp Touchables plus horizontal swipe via gesture-handler `Gesture.Pan`); StreakRow "Current streak 4 days · Best 7 days".

- [ ] **Step 1: Write failing calendarModel tests:** November 2026 for a daily habit created 11-05 with a miss on 11-08 and a level-up on 11-18; weekStart 1 → the first row starts on Mon 10-26 with `empty` cells before Nov 1; 11-01…11-04 `muted`; 11-08 `miss`; 11-18 `levelUp`; 11-26 `isToday`; 11-27 `future` + not tappable. A weekly habit → each row has a `rowResult`. weekStart 0 → the first column is Sunday.
- [ ] **Step 2: Write failing screen tests:** the *why* text renders; "level 2 of 5" renders; the meter has the a11y label "4 of 14 good days toward the next level"; after a closed miss the afterMiss copy plus the why is shown; the right chevron moves to "December 2026" (pressing month arrows works without swiping); `readOnly` hides Edit and the log button.
- [ ] **Step 3: Run** `npx jest src/features/detail`. Expected: FAIL.
- [ ] **Step 4: Implement.** The staircase fills step by step on mount only for the finish screen (Task 19); here it's static.
- [ ] **Step 5: Run.** Expected: PASS.
- [ ] **Step 6: Visual verification (Pixel, both themes):** for Read, Gym, and Drinks: the staircase reads correctly (Drinks descends); the "You are here" outline is visible in dark mode; miss cells are hollow clay rings with no ✕ and no red; level-up chevrons are visible; today is outlined; calendar cells are ≥ 44dp, with the month arrows usable by TalkBack; swiping changes the month. Screenshots `docs/screenshots/detail-*.png`.
- [ ] **Step 7: Commit** `git commit -m "feat(detail): journey, next-level meter and calendar"`

### Task 18: Day sheet: edit, undo, and backfill

**Files:**
- Create: `src/features/detail/DaySheet.tsx`
- Modify: `src/features/detail/DetailScreen.tsx` (open on day tap)
- Test: `src/features/detail/__tests__/DaySheet.test.tsx`

**Interfaces:**
- Consumes: `logEntry(habitId, value, date)`, `editLog`, `deleteLog`, `restoreLog` (Task 10); `AmountSheet` input logic / `parseAmountInput` (Tasks 11, 15); `Sheet`, `Snackbar`.
- Produces: `DaySheet(p: { habitId: string; date: ISODate | null; onClose(): void })`: title is the formatted date; lists entries (time from `createdAt` + formatted value), each with an edit field and a delete Touchable (Lucide `Trash2` in `inkMuted`); an "Add entry" row (for `check`: a single "Mark done" / "Undo done" toggle); the primary action sits in the thumb zone. Delete → removed immediately + Snackbar "Entry deleted" with "Undo" (5s) → `restoreLog` (MASTER §4: no dialog for log deletes).

- [ ] **Step 1: Write failing tests:** opening the sheet for a past day with two entries lists both; deleting one → the Detail total updates and the Snackbar shows "Undo", pressing which restores it; adding "6" on an empty past day (backfill) → that day's calendar cell becomes `hit` and the engine `counter` grows by 1; a check habit's "Undo done" removes today's check.
- [ ] **Step 2: Run** `npx jest DaySheet`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Visual verification (Pixel):** backfill yesterday on a habit with a miss → the miss ring turns into a hit and the level meter updates immediately; the Undo snackbar sits above the tab bar/gesture area; the sheet can be dragged to close.
- [ ] **Step 6: Commit** `git commit -m "feat(detail): day sheet with edit, undo and backfill"`

### Task 19: Moments: level up, finish, and the finish choice

**Files:**
- Create: `src/features/moments/momentsModel.ts`, `src/features/moments/LevelUpSheet.tsx`, `src/features/moments/FinishScreen.tsx`
- Modify: `app/habit/[id]/finish.tsx`, `src/features/home/HomeScreen.tsx` (banner → finish route; host the LevelUpSheet), `src/features/detail/DetailScreen.tsx` (host the LevelUpSheet)
- Test: `src/features/moments/__tests__/momentsModel.test.ts`, `src/features/moments/__tests__/FinishScreen.test.tsx`

**Interfaces:**
- Consumes: `HabitState.levelUpCount`, `finishReached`, `awaitingFinishChoice`; `getAck`/`acknowledge`, `chooseLevelUp`, `keepGuarding`, `complete` (Task 10).
- Produces:
  ```ts
  export type PendingMoment = { type: 'levelUp'; level: number; target: number } | { type: 'finish' } | null;
  export function pendingMoment(s: HabitState, ack: Acknowledgement): PendingMoment; // finish wins over levelUp
  export interface JourneySummary { startTarget: number; finalTarget: number; startedOn: ISODate; days: number }
  export function journeySummary(h: Habit, s: HabitState): JourneySummary;
  export function suggestedNextGoal(s: HabitState): number; // 2 × current final goal (or final total), rounded
  export function FinishScreen(p: { habitId: string }): JSX.Element;
  ```
  Level-up: when `pendingMoment` is `levelUp` for the habit just logged (Home) or viewed (Detail), show the LevelUpSheet ("Level 3: 18 min a day", `title` style, the new staircase step fills over `useMotion().enter`), call `hapticSuccess()`, then `acknowledge({ levelUpsSeen: levelUpCount })` on close. Finish route: fade in the journey summary ("You started at 6 min on Nov 5. 88 days later you read 30 a day." → i18n `moments.journey`), the *why*, and the staircase filling with a 60ms stagger (≤ 900ms total; reduced motion → crossfade only, no burst); `hapticSuccess()`. Choices: build_up / fixed-with-total → "Level up" (a TextField prefilled with `suggestedNextGoal`, editable) → `chooseLevelUp`; cut_down → "Keep guarding" → `keepGuarding`; all kinds → "Mark as completed" → `complete` → navigate to `/completed`. Opening the route acknowledges `finishSeen`. The Home `finishBanner` card shows `home.finishBanner` and navigates to `/habit/[id]/finish`.

- [ ] **Step 1: Write failing tests:** `pendingMoment` with `levelUpCount 2`, `ack.levelUpsSeen 1` → `{ type: 'levelUp', level: 3, ... }`; with `finishReached` and `!finishSeen` → `{ type: 'finish' }`; all seen → `null`. `journeySummary` for a Read habit created `'2026-11-05'` whose finish period is day 88 → `{ startTarget: 6, finalTarget: 30, startedOn: '2026-11-05', days: 88 }` (`days` = `diffDays(startedOn, finish period end) + 1`). `suggestedNextGoal` for F 30 → 60. FinishScreen: a build_up habit shows "Level up" with the input value "60" and "Mark as completed"; a cut_down habit shows "Keep guarding" and no "Level up"; pressing "Mark as completed" calls `complete`.
- [ ] **Step 2: Run** `npx jest src/features/moments`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Visual verification (Pixel, both themes):** with a `__DEV__` seed producing a just-leveled and a just-finished habit, check: the level-up sheet appears once (not again after reopening the app); the finish screen animation is ≤ 1s and restrained (one subtle moment, no looping); with Remove animations on, only the crossfade shows; success haptics fire; after "Mark as completed" the habit is gone from Home and appears in Completed. Screenshots `docs/screenshots/moments-*.png`.
- [ ] **Step 6: Commit** `git commit -m "feat(moments): level-up sheet and finish choice"`

### Task 20: Completed screen, archive, and restore

**Files:**
- Create: `src/features/completed/CompletedScreen.tsx`
- Modify: `app/(tabs)/completed.tsx`
- Test: `src/features/completed/__tests__/CompletedScreen.test.tsx`

**Interfaces:**
- Consumes: `selectCompleted`, `selectArchived`, `selectHabitState`, `restore`, `restartDraft` (Task 10); `journeySummary` (Task 19); `DetailScreen` with `readOnly` (Task 17).
- Produces: `CompletedScreen()`: a `display` title "Completed"; section "FINISHED": cards showing "6 → 30 min · Nov 5 – Feb 1 · 88 days" (i18n `completed.journey`) and the *why* in `why` style; tapping one opens `/habit/[id]` (the Detail route renders `readOnly` when the habit's status is not `active`); a Restart button on each → `/habit/new?restartFrom=<id>`. Section "ARCHIVED": cards with a "Restore" button → `restore`. Empty state when both are empty (`completed.empty`).

- [ ] **Step 1: Write failing tests:** a completed Read habit shows "6 → 30 min" and its why; an archived Gym shows "Restore", and pressing it removes Gym from this screen and puts it back in Home sections; Restart navigates to `/habit/new` with the param `restartFrom`; both lists empty → the empty-state text.
- [ ] **Step 2: Run** `npx jest src/features/completed`. Expected: FAIL.
- [ ] **Step 3: Implement**, including `app/habit/new.tsx` reading `restartFrom` → `HabitFormScreen mode 'restart'`, and `app/habit/[id]/index.tsx` passing `readOnly` for non-active habits.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Visual verification (Pixel, both themes):** a quiet shelf with no badges; the why is readable in italics; restore puts the habit back at the same level; the read-only detail has no Edit or log buttons. Screenshot `docs/screenshots/completed-*.png`.
- [ ] **Step 6: Commit** `git commit -m "feat(completed): finished and archived habits"`

### Task 21: Settings screen

**Files:**
- Create: `src/features/settings/SettingsScreen.tsx`
- Modify: `app/(tabs)/settings.tsx`
- Test: `src/features/settings/__tests__/SettingsScreen.test.tsx`

**Interfaces:**
- Consumes: `settings`, `setSetting` (Task 10); `ThemeProvider` reacts to `settings.theme` (Task 12).
- Produces: `SettingsScreen()` with rows (each ≥ 48dp, label + value): Currency (segmented EUR/USD/GBP/BRL), Week starts on (Monday/Sunday segmented, caption "Applies to new habits." per spec §4), Theme (System/Light/Dark), Evening check (Switch + a time field shown when on, caption "Only if something is still unlogged."), and an About row with the app version (`expo-constants`).

- [ ] **Step 1: Write failing tests:** choosing "Dark" → `setSetting('theme','dark')`, and a `Text` in the tree resolves to the dark `ink`; choosing "Sunday" → the setting changes and an existing habit's `weekStart` is unchanged; toggling the evening check off hides the time field.
- [ ] **Step 2: Run** `npx jest src/features/settings`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Visual verification (Pixel):** switching theme recolors every tab instantly; captions are readable in both themes; the switch has a TalkBack label. Screenshot `docs/screenshots/settings-*.png`.
- [ ] **Step 6: Commit** `git commit -m "feat(settings): currency, week start, theme and evening check"`

---

## Milestone 5: Notifications, release build, and handover

### Task 22: Reminders, notification actions, and the evening check

**Files:**
- Create: `src/notifications/plan.ts`, `src/notifications/categories.ts`, `src/notifications/scheduler.ts`, `src/notifications/actions.ts`, `src/notifications/permissions.ts`
- Modify: `app/_layout.tsx` (register categories, the response listener, and the background task; call sync after `init`), `src/state/store.ts` (call `syncNotifications` after writes that affect reminders or daily logs), `src/features/habitForm/ReminderFields.tsx` (request permission when the reminder is turned on)
- Test: `src/notifications/__tests__/plan.test.ts`, `src/notifications/__tests__/actions.test.ts`, `src/notifications/__tests__/scheduler.test.ts`

**Interfaces:**
- Consumes: store state + `selectHabitState`; `Repository`; `evaluate`.
- Produces:
  ```ts
  // plan.ts (pure)
  export type PlannedNotification =
    | { kind: 'reminder'; id: `reminder:${string}:${number}`; habitId: string; weekday: Weekday; hour: number; minute: number;
        title: string; body: string; categoryId: CategoryId | null }
    | { kind: 'evening'; id: `evening:${ISODate}`; date: ISODate; hour: number; minute: number; count: number };
  export function planNotifications(a: { bundles: HabitBundle[]; states: Record<string, HabitState>; settings: AppSettings;
    today: ISODate; now: Date; t: TFunction }): PlannedNotification[];
  // categories.ts
  export type CategoryId = 'log-check' | 'log-count' | 'log-minutes';
  export function registerCategories(t: TFunction): Promise<void>; // actions: 'done' (check, minutes) / 'plus-one' (count); opensAppToForeground: false
  // scheduler.ts
  export function syncNotifications(plan: PlannedNotification[]): Promise<void>; // cancel all scheduled, then schedule plan (weekly triggers for reminders, date triggers for evening)
  // actions.ts
  export const NOTIFICATION_TASK = 'bad-habits-notification-action';
  export function handleNotificationAction(a: { actionId: string; habitId: string; repo: Repository; today: ISODate }):
    'logged' | 'ignored';
  // permissions.ts
  export function ensureNotificationPermission(): Promise<boolean>; // Android 13+ POST_NOTIFICATIONS
  ```
  Plan rules (spec §7): a reminder only for habits with `status === 'active'` and `reminder.enabled`, one entry per enabled weekday; body = the implementation intention if `whenWhere` is set, else the habit name; category `log-check` for check, `log-minutes` for daily minutes (logs the current target), `log-count` for count; money → no category (tap opens the app on the AmountSheet via `data.url = '/habit/<id>?log=1'`); cut_down → no category. Evening check: when `settings.eveningCheck.enabled`, entries for today (only if `now` is before the time and the count of active daily build_up/fixed habits with an unmet current period is > 0) and for the next 6 days (count = the number of active daily build_up/fixed habits, since nothing is logged yet). Body via `notifications.eveningCheck` with `count`. Cut-down habits never count as "left".
  Action handling: the `done` action logs `currentTarget` (minutes) or 1 (check), `plus-one` logs 1. **Return `'ignored'` and write nothing** when the habit is missing, not `active`, `today < createdOn`, or check is already done today (Review Focus 5). Foreground: `Notifications.addNotificationResponseReceivedListener` → `handleNotificationAction` → `store.init()` refresh. Background/killed (Android): `TaskManager.defineTask(NOTIFICATION_TASK, …)` + `Notifications.registerTaskAsync(NOTIFICATION_TASK)`, which opens the DB with `createRepository(db)` directly. If verification shows the background path doesn't fire on a platform, set `opensAppToForeground: true` for that platform's categories and handle in the listener (spec §7: never lose a tap).

- [ ] **Step 1: Write failing `plan` tests:** a Read reminder Mon–Fri 21:00 → 5 reminder entries with `categoryId 'log-minutes'` and body "I will read at 21:00 after dinner, on the couch."; an archived habit → no entries; a cut_down habit with a reminder → `categoryId null`; evening check at 21:30 with `now` 20:00 and one of two daily habits unmet → today's entry has `count 1`; all met → no entry for today but 6 future entries; `now` 22:00 → no entry for today; evening disabled → no evening entries.
- [ ] **Step 2: Write failing `actions` tests** with the fake repo: `done` on an active minutes habit at level target 12 → a log of 12 for today, returns `'logged'`; a deleted habit id → `'ignored'` and no log; an archived/completed habit → `'ignored'`; a check already done today → `'ignored'` (no double log); an unknown actionId → `'ignored'`.
- [ ] **Step 3: Write a failing `scheduler` test** with mocked `expo-notifications`: `syncNotifications(plan)` calls `cancelAllScheduledNotificationsAsync` once, then `scheduleNotificationAsync` once per entry, with `trigger: { type: 'weekly', weekday: weekday + 1, hour, minute }` for reminders (Expo weekdays are 1–7 starting Sunday) and `{ type: 'date', date }` for evening entries; `identifier` equals the planned `id`.
- [ ] **Step 4: Run** `npx jest src/notifications`. Expected: FAIL.
- [ ] **Step 5: Implement.** Debounce `syncNotifications` calls from the store (500ms) so rapid logging doesn't thrash the scheduler.
- [ ] **Step 6: Run.** Expected: PASS.
- [ ] **Step 7: Device verification (Pixel, development build: `eas build --profile development --platform android`, then `npx expo start --dev-client`):** (a) set a reminder 2 minutes ahead → it arrives with the intention text and a "Done" button; (b) with the app **swiped away**, tap "Done" → reopen the app: today is logged and no duplicate appears; (c) tap the notification body of a money habit → the app opens on the amount entry; (d) evening check: one notification at the set time only while a daily habit is unmet; logging everything before then → no notification; (e) deny the permission → the reminder toggle explains how to enable it and nothing crashes. Write down the result of (b). If it failed, switch Android categories to `opensAppToForeground: true`, re-run (b), and note the fallback in the README.
- [ ] **Step 8: iOS smoke (Expo Go):** reminders schedule and appear; action buttons may open the app (accepted per spec §3).
- [ ] **Step 9: Commit** `git commit -m "feat(notifications): reminders, log actions and evening check"`

### Task 23: EAS build, docs, and full phase 1 verification

**Files:**
- Create: `eas.json`
- Modify: `README.md`, `CLAUDE.md`, `app.json` (version `1.0.0`, `android.versionCode 1`, icon/splash using the `bg` paper color `#F6F1E7` from tokens)

**Interfaces:**
- Produces: `eas.json` profiles `development` (`developmentClient: true`, `distribution: internal`), `preview` (`distribution: internal`, `android.buildType: apk`), `production` (placeholder for a later store phase).

- [ ] **Step 1: Write `eas.json`.** Run `npx eas-cli build --profile preview --platform android`. Expected: a downloadable APK URL. Install it on the Pixel.
- [ ] **Step 2: Run** `npx eas-cli build --profile preview --platform ios --non-interactive` only if credentials allow; otherwise confirm `npx expo start` + Expo Go on an iPhone renders Home without errors (spec §3), and record which one was done.
- [ ] **Step 3: Update README.md:** what the app is (spec §1), commands (`npm start`, `npm test`, single test `npx jest path -t "name"`, `npm run db:generate`, the EAS profiles), the architecture paragraph (engine → data → state → features), and links to the spec, plan, and design system.
- [ ] **Step 4: Update CLAUDE.md** (replace the "Current state" section): the commands above; the architecture rules a future session must keep (domain purity + ESLint guard; state derived only via `evaluate`; every write goes through `Repository`; tokens via `useTheme` only; strings via i18n; migrations via `npm run db:generate`, never hand-edited); Android-first verification; pointers to the spec and MASTER.md.
- [ ] **Step 5: Full verification on the installed APK (Pixel), both themes:** go through spec §2's goals one by one: create the four sample habits; quick log each; backfill yesterday; edit Read's goal; archive and restore Gym; get a level-up via a `__DEV__` seed; finish → Level up and → Mark as completed; reminder + notification action with the app killed; evening check; reduced motion; font scale 1.3×; TalkBack pass on Home and Detail; airplane mode the whole time (offline). Record pass/fail per item in the PR description.
- [ ] **Step 6: Final checks:** `npm run typecheck && npm run lint && npm run format:check && npm test -- --coverage && python design-system/bad-habits/contrast.py`. Expected: all green; `src/domain/engine` coverage ≥ 95% lines.
- [ ] **Step 7: Commit and push** `git commit -m "chore: EAS profiles, docs and phase 1 verification"`, `git push`, and confirm CI is green. Integration goes through superpowers:finishing-a-development-branch.

---

## Spec coverage map

| Spec | Task |
|---|---|
| §4 habit model, combos, periods, pace | 2, 7, 8 |
| §5.2 ladders/rounding | 3 |
| §5.3 judging, warm-up | 4 |
| §5.4 levels, miss rules, finish | 5, 7 |
| §5.5 fixed, streak, total, overflow | 6, 7 |
| §5.6 finish moment and choices | 7, 10, 19 |
| §5.7 archive pause / completed freeze | 4, 7, 10, 20 |
| §5.8 revisions | 5, 7, 10, 16 |
| §6 logging, backfill, undo, storage units | 10, 11, 15, 18 |
| §7 reminders, actions, evening check | 22 |
| §8.1–8.6 screens and moments | 14–21 |
| §9 data model, UUIDs, schema version, no pruning | 2, 9 |
| §10 quality bar, CI | 1, all test steps, 23 |
| §3 Android-first, EAS, no store | 1, 22, 23 |
| MASTER tokens, type, a11y, motion, copy | 11, 12, 13, every screen task's visual step |
