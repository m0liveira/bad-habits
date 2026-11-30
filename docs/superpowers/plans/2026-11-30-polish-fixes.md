# Polish batch 1: fixes and shared pieces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the nine batch-1 items of the polish round: stale notifications, keyboard over sheets, the snackbar, a header fade, unit plurals, sliding long titles, centred illustrations, the dark-mode nav bar, and button shapes.

**Architecture:** Each item is a self-contained change to a shared piece (`src/ui/`, `src/notifications/`, `src/lib/format.ts`) plus its adoption on screens. The only data change is a nullable `unit_one` column for a count habit's singular unit, carried through the repository, form, backup and share link.

**Tech Stack:** Expo SDK 58, React Native, TypeScript strict, Reanimated 4, react-native-svg, `@gorhom/bottom-sheet` v5, `react-native-keyboard-controller`, expo-notifications 58, Drizzle + expo-sqlite, Jest + RNTL v14 (async APIs).

**Spec:** `docs/superpowers/specs/2026-11-30-polish-round-design.md` §5 (batch 1). Read §1–3 and §5; §6 is later batches, out of scope here.

All app paths below are relative to `bad-habits/`; `docs/` and `design-system/` are at the repo root.

## Global Constraints

- All `CLAUDE.md` rules: tokens only through `useTheme()` (no raw hex, no ad-hoc sizes); new colour tokens go in `design-system/bad-habits/tokens.json` and `python design-system/bad-habits/contrast.py` must pass; every user-facing string in `src/i18n/en.ts`; writes only through `Repository`; migrations only from `npm run db:generate`; `ConfirmDialog`, never `Alert`.
- No new native module (anything needing a new EAS build) without the author's OK.
- Reduced motion (`useMotion()` from `src/ui/motion.ts`) turns every new animation into its final state; TalkBack always gets the full text (sliding titles keep the full name as their accessibility label).
- Kind copy, never shaming (MASTER §7).
- Each task appends its own section to the device checklist `docs/verification/feat-polish-fixes.md` (created in Task 1, indexed in `docs/verification/README.md`), with a **How** note per item, in the style of `docs/verification/feat-annual-recap.md`.
- Before each commit: `npm run typecheck && npm run lint && npm run format:check && npm test` green in `bad-habits/`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A count habit with an old backup or old share link (no singular field) must still import/open and read "1 page" via the rule — never "1 null" or a validation failure. (Task 5 tests both.)
2. Editing an existing count habit whose stored singular differs from the rule (e.g. "glass" for "glasses") must not overwrite the singular when the plural is retyped. (Task 5 form test.)
3. Swiping the snackbar away while it offers Undo must never run Undo, and its auto-hide timer must not fire `onHide` a second time after a swipe. (Task 3 tests.)
4. A notification scheduled by an earlier app run, with an identifier the current plan no longer has, must be gone after the next sync. (Task 1 test.)
5. Short names that fit never slide, and a name that changes (rename) re-measures instead of sliding by the old overflow. (Task 6 tests on the pure helper.)

---

### Task 1: Stale notifications are replaced on every sync

Spec §5.1. Reported: reminders keep arriving for a habit that was changed (time/days), archived or deleted, and the evening check keeps arriving at a time that was changed. The JS plan is correct (`planFromState` excludes inactive habits; `setSetting` updates the store, which triggers `startNotificationSync`), so the suspect is the native replace step in `syncNotifications`: `cancelAllScheduledNotificationsAsync` followed by scheduling.

**Files:**
- Modify: `src/notifications/scheduler.ts`
- Modify: `src/dev/NotificationDiagnostics.tsx` (scheduled-vs-plan view)
- Test: `src/notifications/__tests__/scheduler.test.ts`
- Create: `docs/verification/feat-polish-fixes.md`; Modify: `docs/verification/README.md` (index row)

**Interfaces:**
- Produces: `syncNotifications(plan: PlannedNotification[]): Promise<void>` (same signature; stronger guarantee: afterwards the scheduled identifiers equal the plan's ids). `staleIds(scheduled: string[], plan: PlannedNotification[]): string[]` exported from `scheduler.ts`.

- [ ] **Step 1: Investigate.** Read the Android implementation of `cancelAllScheduledNotificationsAsync`, `cancelScheduledNotificationAsync` and `scheduleNotificationAsync` in `node_modules/expo-notifications/android/` (the scheduler/`NotificationScheduler`/`SharedPreferencesNotificationsStore` classes). Write down in the task report what cancelAll actually cancels (stored requests only? alarms? repeating triggers that re-arm after firing?) and whether anything could survive it. If you find a concrete cause, the fix in Step 4 must address it directly, and the test in Step 2 must reproduce it.
- [ ] **Step 2: Write the failing tests** in `scheduler.test.ts` (mock `expo-notifications` as the file already does; make `getAllScheduledNotificationsAsync` return a list):
  - `cancels every scheduled notification that is not in the plan, one by one`: scheduled `['reminder:old:daily', 'evening:2026-11-29', 'reminder:h1:daily']`, plan with only `reminder:h1:daily` → `cancelScheduledNotificationAsync` called with `'reminder:old:daily'` and `'evening:2026-11-29'`, and `scheduleNotificationAsync` called once with identifier `'reminder:h1:daily'`.
  - `re-checks after scheduling and cancels anything left over`: `getAllScheduledNotificationsAsync` returns a stale id again on the second call → it is cancelled and `console.warn` is called once.
  - `staleIds returns the scheduled ids the plan does not have`: `staleIds(['a','b'], [{id:'b',…}])` → `['a']`.
- [ ] **Step 3: Run** `npx jest src/notifications/__tests__/scheduler.test.ts` — Expected: the three new tests FAIL.
- [ ] **Step 4: Implement** in `scheduler.ts`: `syncNotifications` = ensure channel → read scheduled ids → cancel each stale one by id → `cancelAllScheduledNotificationsAsync()` → schedule the plan → read scheduled ids again → cancel any id not in the plan and `console.warn('Notifications left over after sync', ids)`. Plus the direct fix for whatever Step 1 found.
- [ ] **Step 5: Diagnostics.** In `NotificationDiagnostics` add a "Scheduled vs plan" block: the scheduled identifiers (from `getAllScheduledNotificationsAsync`) next to the current plan's ids (`planFromState`), with stale ones marked "not in plan". `__DEV__` gallery only, plain text is fine.
- [ ] **Step 6: Run** the scheduler tests, then the full check. Expected: PASS.
- [ ] **Step 7: Checklist.** Create `docs/verification/feat-polish-fixes.md` (header like `feat-annual-recap.md`: title, link to README setup, and "No native changes: the current development build works" unless a later task says otherwise) with section **Notifications** and four items, each with a How using a reminder 2 minutes ahead and the gallery's Scheduled vs plan block: changed reminder time fires only at the new time; archived habit's reminder never fires; deleted habit's reminder never fires; changed evening-check time fires only at the new time. Add the index row to `docs/verification/README.md`.
- [ ] **Step 8: Commit** `fix: replace stale scheduled notifications on every sync`.

### Task 2: Sheet inputs stay above the keyboard

Spec §5.2. `src/ui/Sheet.tsx` sets no keyboard props; `DaySheet` uses `BottomSheetTextInput`, `AmountSheet` uses a plain `TextInput` through `TextField`.

**Files:**
- Modify: `src/ui/Sheet.tsx`, `src/features/logging/AmountSheet.tsx`, any other `TextField` inside a `Sheet` (grep `<Sheet`)
- Test: `src/ui/__tests__/Sheet.test.tsx`, `src/features/logging/__tests__/AmountSheet.test.tsx` (or its existing test file)

**Interfaces:**
- Produces: `Sheet` passes `keyboardBehavior="interactive"`, `keyboardBlurBehavior="restore"`, `android_keyboardInputMode="adjustResize"` to `BottomSheetModal`. Every text input inside a sheet uses `TextField` with `input={BottomSheetTextInput}`.

- [ ] **Step 1: Failing tests.** `Sheet.test.tsx`: `tells the sheet to move with the keyboard` — the mocked `BottomSheetModal` receives those three props (extend the jest mock in `jest.setup.ts` to record props if needed). Amount sheet test: `uses the sheet-aware text input` — the rendered input is the `BottomSheetTextInput` mock.
- [ ] **Step 2: Run** them — Expected: FAIL.
- [ ] **Step 3: Implement** the props in `Sheet` and `input={BottomSheetTextInput}` in `AmountSheet` (and any other sheet input found).
- [ ] **Step 4: Run** — Expected: PASS; full check green.
- [ ] **Step 5: Checklist** section **Sheets and the keyboard**: the Amount sheet (open it from a habit card on Today) and the calendar Day sheet: the input and its button stay visible above the keyboard, at default and at 1.3x font.
- [ ] **Step 6: Commit** `fix: keep sheet inputs above the keyboard`.

### Task 3: Snackbar above the nav bar, dismissable, in the app's style

Spec §5.3. Users: `HomeScreen`, `DetailScreen`, `useLogAction` (used on Home and Detail), `RecapStory`, dev gallery. The nav bar sits at `insets.bottom + space.md` with height `size.navBarHeight` (`src/shell/FloatingTabBar.tsx`); only tab screens have it.

**Files:**
- Modify: `src/ui/Snackbar.tsx`, its callers, `src/i18n/en.ts`
- Test: `src/ui/__tests__/Snackbar.test.tsx`

**Interfaces:**
- Produces: `snackbarBottom(p: { insetBottom: number; aboveNavBar: boolean; navBarHeight: number; space: { sm: number; md: number; lg: number } }): number` exported from `Snackbar.tsx` — `aboveNavBar` → `insetBottom + space.md + navBarHeight + space.sm`, else `insetBottom + space.lg`. `Snackbar` gains `aboveNavBar?: boolean` (default false); `HomeScreen` and `useLogAction` when used on Home pass `true` (give `useLogAction` an option for it).
- Dismiss: swipe left/right or down past a threshold (gesture-handler `Gesture.Pan`, installed) or a close button (`X` icon, `accessibilityLabel` `t('common.dismiss')`), both call `onHide` once and never `onAction`.
- Look: `surface` background, `border` 1 dp outline, `radius.md`, the nav bar's lift (same shadow values as `FloatingTabBar`; in dark mode no shadow, as Task 8 does for the nav bar), `ink` text, `primary` action label.

- [ ] **Step 1: Failing tests**:
  - `snackbarBottom places it above the nav bar on tab screens` (numbers: inset 24, navBar 64, sm 8, md 12, lg 16 → 108) `and above the gesture area elsewhere` (→ 40).
  - `the close button hides it without running the action`: press close → `onHide` once, `onAction` not called.
  - `hides once even if the timer fires after a dismissal`: press close, advance timers past `durationMs` → `onHide` called once in total.
  - `uses the surface colour and an outline` (style has `colors.surface` and `colors.border`).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Swipe: a `GestureDetector` with a Pan; past 64 dp horizontally or 32 dp down it animates out (reduced motion: hides at once) and calls `onHide`; otherwise springs back. Guard so `onHide` runs once per showing.
- [ ] **Step 4: Run** — Expected: PASS; full check green.
- [ ] **Step 5: Checklist** section **Snackbar**: on Today it sits above the nav bar, not behind it; on Detail above the gesture bar; swipe sideways and down dismisses; the × dismisses; neither runs Undo; light and dark look.
- [ ] **Step 6: Commit** `feat: snackbar above the nav bar, dismissable, in the app's style`.

### Task 4: Header fade on scrolling screens

Spec §5.4 and `docs/screenshots/fading.png`. Scroll containers: Home `SectionList`, Completed `FlatList`, Detail / form / Finish `KeyboardAwareScrollView`, Settings and the dev gallery via `<Screen scroll>`.

**Files:**
- Create: `src/ui/ScrollFade.tsx`
- Modify: `src/ui/Screen.tsx` (scroll mode), `HomeScreen.tsx`, `CompletedScreen.tsx`, `DetailScreen.tsx`, `HabitFormScreen.tsx`, `FinishScreen.tsx`
- Test: `src/ui/__tests__/ScrollFade.test.tsx`

**Interfaces:**
- Produces: `ScrollFade(p: { children: ReactNode; height?: number }): JSX.Element` — a `flex: 1` wrapper that renders its child and, absolutely at its top, an `Svg` with a vertical `LinearGradient` from `colors.bg` (opacity 1) to `colors.bg` (opacity 0), `pointerEvents="none"`, hidden from accessibility, default height `space.xl`.

- [ ] **Step 1: Failing tests**: `draws a fade from the background colour at the top` (the gradient stops use `colors.bg` with stop opacity 1 then 0; `pointerEvents` is `none`) and `hides the fade from screen readers`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `ScrollFade`; wrap each scroll container listed above directly (the fade sits at the top edge of the scrolling area, below any fixed title or tabs). Give each container `paddingTop` ≥ the fade height so content at rest is not faded.
- [ ] **Step 4: Run** — Expected: PASS; full check green; existing screen tests still pass.
- [ ] **Step 5: Checklist** section **Header fade**: on Today (each period tab), Completed, Detail, the form, Settings: content fades out under the top part when scrolled, nothing is faded at rest, light and dark.
- [ ] **Step 6: Commit** `feat: fade content under the top of scrolling screens`.

### Task 5: Singular units for count habits

Spec §5.5 (decided B). Units are free text (`habit.unit`), shown through `formatAmountUnit` in `src/lib/format.ts` (12 callers: grep).

**Files:**
- Modify: `src/data/schema.ts` (`unitOne: text('unit_one')`), then `npm run db:generate` (new migration; never hand-edit `drizzle/`)
- Modify: `src/domain/types.ts` (`Habit.unitOne: string | null`), `src/data/repository.ts`, `src/state/store.ts` (`unitFor` sibling), `src/domain/habitForm.ts` (`HabitDraft.unitOne: string`, validation), `src/features/habitForm/useHabitForm.ts`, `HabitFormScreen.tsx`, `src/backup/backupFile.ts`, `src/features/share/sharePayload.ts`, `src/lib/format.ts`, every `formatAmountUnit` caller, `src/i18n/en.ts`, `test/factories.ts`, `src/dev/*` seeds
- Test: `src/lib/__tests__/format.test.ts`, `src/domain/__tests__/habitForm.test.ts`, `src/features/habitForm/__tests__/HabitFormScreen.test.tsx`, `src/backup/__tests__/backupFile.test.ts`, `src/features/share/__tests__/sharePayload.test.ts`, `src/state/__tests__/store.test.ts`, `src/data/__tests__/` repository test

**Interfaces:**
- Produces: `singularOf(unit: string): string` in `src/lib/format.ts` — trims; drops one trailing `s` when the word is longer than one letter and does not end in `ss` ("pages"→"page", "times"→"time", "class"→"class", "s"→"s").
- `formatAmountUnit(value, measure, currency, unit, t, unitOne?: string | null)` — for `count` with a unit: value `1` uses `unitOne?.trim() || singularOf(unit)`, any other value uses `unit`.
- Draft field `unitOne: string` (default `''`); error keys reuse `unitRequired` / `unitTooLong` on `unitOne`. Store writes `unitOne` only for count habits (null otherwise), trimmed.
- Form: label `form.unit` becomes "Unit (many)", new `form.unitOne` "Unit (one)" with placeholder from `form.unitOnePlaceholder` ("page"). While the singular field has not been edited by hand, typing in the plural sets it to `singularOf(plural)`. Opening the edit form: the singular counts as hand-edited when the stored `unitOne` is non-null and differs from `singularOf(unit)`; a null stored value is filled from the rule.
- Backup: `unitOne` optional on habits (absent or null both valid); `BACKUP_FORMAT` stays 1. Share link: `unitOne` optional string; `shareDraft` sends `habit.unitOne ?? singularOf(habit.unit ?? '')`.

- [ ] **Step 1: Failing tests** (names and assertions):
  - format: `singularOf` cases above; `formatAmountUnit(1,'count','EUR','pages',t)` → `'1 page'`; `(2,…)` → `'2 pages'`; `(0,…)` → `'0 pages'`; `(1,'count','EUR','glasses',t,'glass')` → `'1 glass'`; `(1,'minutes',…)` unchanged.
  - habitForm: `a count habit needs a singular unit` → `errors.unitOne === 'unitRequired'` when blank.
  - HabitFormScreen: `typing the plural fills the singular` ("pages" → singular field "page"); `a hand-edited singular is kept when the plural changes` (type "glasses", set singular "glass", retype plural "glassess" → singular stays "glass"); `editing keeps a stored singular that differs from the rule`.
  - store: `saves the singular for count habits only`.
  - repository (testDb): `round-trips unitOne`.
  - backupFile: `imports a backup without unitOne` (habit gets `unitOne: null`) and `exports unitOne`.
  - sharePayload: `opens an older link without unitOne` (draft `unitOne` = rule result) and `carries unitOne`.
- [ ] **Step 2: Run** those files — Expected: FAIL.
- [ ] **Step 3: Implement** the schema change and run `npm run db:generate`; then types, repository, store, form, backup, share, format; then pass `habit.unitOne` at every `formatAmountUnit` call that has a habit (leave the rule fallback for draft previews, passing `draft.unitOne`).
- [ ] **Step 4: Run** — Expected: PASS; full check green; `npx expo export --platform android` compiles (revert any `tsconfig.json` rewrite).
- [ ] **Step 5: Checklist** section **Plurals**: create a count habit "pages": the singular fills as "page"; log 1 → "1 page", 2 → "2 pages"; an existing count habit made before this build reads "1 page" without editing; a habit "glasses" with singular fixed to "glass" reads "1 glass"; a backup made before this build restores; a share link from the old build opens.
- [ ] **Step 6: Commit** `feat: singular units for count habits`.

### Task 6: Long titles slide into view

Spec §5.6. Today names wrap to two lines (`numberOfLines={2}` in `HabitCard`, `DetailScreen` title, `CompletedScreen`).

**Files:**
- Create: `src/ui/SlidingText.tsx`
- Modify: `src/features/home/HabitCard.tsx`, `src/features/detail/DetailScreen.tsx`, `src/features/completed/CompletedScreen.tsx`, `src/ui/Sheet.tsx` (title), recap card name lines where a habit name stands on its own line (`RecapCardView.tsx`)
- Test: `src/ui/__tests__/SlidingText.test.tsx`

**Interfaces:**
- Produces: `SlidingText(p: { children: string; variant?: TextVariant; color?: ColorToken; style?: StyleProp<TextStyle>; accessibilityRole?: AccessibilityRole })` and the pure `slidePlan(p: { textWidth: number; boxWidth: number; reducedMotion: boolean }): null | { distance: number; slideMs: number }` — null when the text fits (`textWidth <= boxWidth`) or under reduced motion; else `distance = textWidth - boxWidth` and `slideMs = max(1200, round(distance / 30 * 1000))` (30 dp/s).
- Behaviour: at rest one line with a tail ellipsis. When `slidePlan` is non-null: wait 2000 ms, slide the unclipped text left by `distance` over `slideMs`, hold 1500 ms, slide back over `slideMs`, hold 2000 ms, repeat (Reanimated `withRepeat(withSequence(withDelay…))`). Width is measured with `onLayout` on the box and on a hidden unconstrained copy; re-measured when `children` changes. The root's `accessibilityLabel` is the full text and the moving copy is hidden from accessibility.

- [ ] **Step 1: Failing tests**: `slidePlan` → null when it fits (100 in 120), null under reduced motion, `{distance: 60, slideMs: 2000}` for 180 in 120, `slideMs` floor 1200 for a 10 dp overflow; component: `reads the full name to screen readers` (label equals the full long text), `shows one line with an ellipsis` (`numberOfLines` 1, `ellipsizeMode` `tail`).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** and adopt it in the files listed (replacing `numberOfLines={2}` name text). Keep each screen's existing accessibility labels and roles (e.g. the Detail title stays `accessibilityRole="header"`).
- [ ] **Step 4: Run** — Expected: PASS; full check green; existing screen tests that query names by text still pass (update queries only where the text node changed, not the assertion's meaning).
- [ ] **Step 5: Checklist** section **Long titles**: a habit named "Read a chapter of a novel every evening before bed": one line with "…" on Today, Detail, Completed and the share sheet title; after a moment it slides to the end and back; short names never move; Remove animations on → it never moves; TalkBack reads the whole name.
- [ ] **Step 6: Commit** `feat: long titles stay on one line and slide into view`.

### Task 7: Empty states in the middle of the page

Spec §5.7. `EmptyState` is used in `HomeScreen` (two cases) and `CompletedScreen`.

**Files:**
- Modify: `src/ui/EmptyState.tsx`, `HomeScreen.tsx`, `CompletedScreen.tsx`
- Test: `src/ui/__tests__/EmptyState.test.tsx`, the two screen tests

**Interfaces:**
- Produces: `EmptyState` root style gains `flex: 1, justifyContent: 'center'`; the list hosting it gets `contentContainerStyle` with `flexGrow: 1` when it shows the empty state (or the empty state is rendered outside the list), so the drawing sits in the middle of the space left below the header/tabs.

- [ ] **Step 1: Failing tests**: `EmptyState centres itself in the space it is given` (root style includes `flex: 1` and `justifyContent: 'center'`); Home and Completed: `the empty list lets the empty state fill the page` (the list's `contentContainerStyle` has `flexGrow: 1` when empty, or the empty state's parent has `flex: 1`).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS; full check green.
- [ ] **Step 5: Checklist** section **Empty states**: fresh install Today, an empty period tab, empty Completed and Archived: the drawing and text sit in the middle of the page, also at 1.3x font.
- [ ] **Step 6: Commit** `fix: centre empty states on the page`.

### Task 8: Nav bar in dark mode and button shapes

Spec §5.8–5.9.

**Files:**
- Modify: `design-system/bad-habits/tokens.json` (new colour `surfaceRaised`: light `#FBF8F2` (= surface), dark `#2D2A25`), `design-system/bad-habits/contrast.py` (add pairs `("inkMuted","surfaceRaised",4.5)` and `("ink","surfaceRaised",4.5)`), `src/theme/tokens.ts` (colour name union), `src/shell/FloatingTabBar.tsx`, `src/features/home/HomeScreen.tsx` (New habit button), `src/features/recap/RecapStory.tsx` (pill buttons)
- Test: `src/shell/__tests__/FloatingTabBar.test.tsx` (create if missing), `src/features/home/__tests__/HomeScreen.test.tsx`, `src/features/recap/__tests__/RecapStory.test.tsx`

**Interfaces:**
- Consumes: the theme's current scheme from `useTheme()` (check its shape: the name of the light/dark flag).
- Produces: nav bar background `colors.surfaceRaised`, 1 dp `colors.border` outline in both themes; in dark: `elevation: 0`, `shadowOpacity: 0`. New habit button: `borderRadius: radius.md` (the quick-log button's shape) instead of `radius.pill`. Recap text buttons: `radius.sm` (both the `Touchable radius` prop and the style).

- [ ] **Step 1: Failing tests**: `the nav bar has no shadow in dark mode` (dark theme render: style `elevation` 0 and `shadowOpacity` 0) and `keeps its shadow in light mode`; `the New habit button uses the quick-log button's shape` (`borderRadius === radius.md`); `the recap buttons use the standard button shape` (`radius.sm`).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**; run `python design-system/bad-habits/contrast.py` from the repo root — Expected: all pairs pass (if `#2D2A25` fails a pair, lighten in small steps until it passes and note the value in the report).
- [ ] **Step 4: Run** — Expected: PASS; full check green.
- [ ] **Step 5: Checklist** section **Nav bar and buttons**: in dark mode the nav bar has no shadow and stands out by its lighter colour and outline; light mode unchanged; the New habit button is a rounded square like the cards' + buttons; the recap's Share, Watch again and Done have the app's button corners.
- [ ] **Step 6: Commit** `feat: dark nav bar without shadow; consistent button shapes`.
