# Polish batch 3: Today and its cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real percentages, final-goal bars with a current-goal mark, hold-to-count logging and collapsible groups on Today.

**Architecture:** Card numbers stay in the pure `features/home/homeModel.ts`. The hold lives in `QuickLogButton` on a gesture-handler pan that activates after a long press, with pure timing helpers. Closed groups are a device-local list in the settings table, outside the exported settings. No engine, schema, migration, backup-format or share-version change.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Reanimated 4, react-native-gesture-handler, Zustand, i18next, Jest + RNTL v14 (async: `await` render and `fireEvent`).

**Spec:** `docs/superpowers/specs/2026-11-30-polish-round-design.md`, §2, §3 and "Batch 3 in detail" in §6 only.

App paths are relative to `bad-habits/`; `docs/` and `design-system/` are at the repo root.

## Global Constraints

- All `CLAUDE.md` rules: tokens only through `useTheme()` (no raw hex, no ad-hoc sizes); strings in `src/i18n/en.ts`; writes through the store/`Repository`; `src/domain/` stays pure; `ConfirmDialog`, never `Alert`.
- No change to `src/domain/engine/`, `src/data/schema.ts`, `drizzle/`, `BACKUP_FORMAT` or `SHARE_VERSION`; no new native module.
- Graphify-first (`docs/HANDOFF.md` §1): query the graph before opening files, read narrowly, confirm with Grep. Keep it local; never commit `graphify-out/`. The graph lacks SQL and `tokens.json`.
- Reduced motion (`useMotion()`) turns every new animation into its final state. TalkBack gets every state and every action. Colour is never the only sign (MASTER). Kind copy, never shaming.
- Create and edit files with Write/Edit, not scripts or heredocs. Never commit `tsconfig.json` (Expo rewrites it) or `docs/HANDOFF.md` (git-ignored).
- Each task that changes what the author sees appends its section to `docs/verification/feat-polish-today.md` (created in Task 1, indexed in `docs/verification/README.md`), each item with a **How** note in the style of `docs/verification/feat-polish-form.md`. JS reload only, no new build; a backup outside the app before anything that changes real habits.
- Before each commit, in `bad-habits/`: `npm run typecheck && npm run lint && npm run format:check && npm test` green. Commit messages end with a `Co-Authored-By:` line naming the model that wrote them.

## Review Focus

1. A hold is in progress when the app goes to the background, the card unmounts or its habit is deleted: nothing is logged and no timer keeps running. (Task 2)
2. A build-up habit whose current goal is at or above its final goal (last level, or an edited goal): the bar is full at the final goal with no mark past the end. (Task 1)
3. Every group on a tab is closed: the headings stay, the "no habits yet" page does not appear. (Task 4)
4. The stored closed-groups value is missing or not a list of strings: all groups are open and the app starts. (Task 4)
5. A restored or imported backup leaves the closed groups as they are on the phone, and the key is not in an exported file. (Task 4)

---

### Task 1: Real percentages and final-goal bars

**Files:**
- Modify: `src/features/home/homeModel.ts`, `src/ui/ProgressBar.tsx`, `src/features/home/HabitCard.tsx`, `src/features/detail/PeriodBox.tsx`, `app/dev/gallery.tsx`, `src/i18n/en.ts`
- Modify docs: `design-system/bad-habits/MASTER.md` (Habit card row 2, and any other pace-tick line), `docs/superpowers/specs/2026-11-26-bad-habits-design.md` (pace marker lines around 82 and 207)
- Create: `docs/verification/feat-polish-today.md`; Modify: `docs/verification/README.md`
- Test: `homeModel.test.ts`, `ProgressBar.test.tsx`, `HomeScreen.test.tsx`

**Interfaces:**
- Produces: `CardModel.bar: { value: number; max: number; mark?: number; tone }` (`pace` is gone). `ProgressBar` prop `mark?: number` replaces `pace`, `testID="goal-mark"` replaces `pace-tick`, same size and colours.

- [ ] **Step 1: Write the failing tests.**
  - `homeModel.test.ts`: `shows the real share of the goal past 100%` (daily 30 min goal, 60 logged → `goalText` `'200% of 30 min'`; fixed until 100, 150 logged → starts `'150% of'`; nothing logged → `0%`); `a weekly or monthly build-up bar runs to the final goal with a mark at the current one` (`gym({ target/final })` fixture: final 6, current target below it → `bar.max` 6, `bar.mark` = the current target, `bar.value` = the total; `progressText` still names the current target); `no mark once the current goal is the final one`, also when the current target is above the final goal (max is the final goal); `fixed, yes/no and cut-down weekly bars keep their scale with no mark`; `daily bars have no mark and end at today's goal`; `says behind pace in words` (weekly build-up and weekly fixed behind → `leftText` ends `' · behind pace'`; on pace, met, daily, cut-down and yes/no do not contain it).
  - `ProgressBar.test.tsx`: `shows the goal mark only when given`; `keeps the mark inside the bar` (`mark` 0, at and above `max` after a 100-wide layout).
  - `HomeScreen.test.tsx`: the card's accessibility label contains `behind pace` for a behind weekly habit, once.
- [ ] **Step 2: Run** `npx jest src/features/home src/ui/__tests__/ProgressBar.test.tsx` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `percentOf` keeps its floor of 0 and loses its ceiling. The final goal of a build-up habit is `revision.finalGoal ?? last ladder step`, shared with `goalText`. `behind pace` is `t('home.behind', { left })` = `'{{left}} · behind pace'`, used when `tone === 'behind'`. `ProgressBar`'s spoken "behind pace" must not be doubled with the label: drop it from the bar's value text where the label already says it. The fill's tone rules are unchanged.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Docs and checklist.** MASTER and the main spec describe the goal mark and the words. Checklist (title, README setup link, JS reload only) section **Percentages and bars**: 200% on a daily habit; weekly and monthly build-up mark on Today and Detail; last level has no mark; fixed, yes/no, cut-down unchanged; "behind pace" text in light, dark and at 1.3x font.
- [ ] **Step 6: Commit** `feat: real percentages; weekly and monthly bars run to the final goal`.

### Task 2: Hold to count on the quick-log button

**Files:**
- Create: `src/ui/holdCount.ts`, `src/ui/__tests__/holdCount.test.ts`
- Modify: `src/ui/QuickLogButton.tsx`, `src/lib/feedback.ts`, `jest.setup.ts` only if its gesture stand-in lacks a builder method
- Test: `src/ui/__tests__/QuickLogButton.test.tsx`

**Interfaces:**
- Produces:
  - `holdCount.ts`: `HOLD_START_MS = 400`, `HOLD_CANCEL_SLOP = 24`, `nextTickMs(count: number): number` (333 below 10, 120 from 10), `isOffButton(x: number, y: number, size: number): boolean` (true when the finger is more than `HOLD_CANCEL_SLOP` outside the `size` square).
  - `QuickLogButton` props: `hold?: { max: number; onCommit(count: number): void; onAddAmount(): void; addAmountLabel: string }`. Without it the button behaves as today.
  - `feedback.ts`: `hapticTick(): void` (`Haptics.selectionAsync`, failures ignored).

- [ ] **Step 1: Write the failing tests** (mock `Gesture.Pan` capturing callbacks as `Snackbar.test.tsx` does; fake timers).
  - `holdCount.test.ts`: `nextTickMs` 333 for 1 and 9, 120 for 10 and 50; `isOffButton` false at the centre, at the edge and at 24 outside, true at 25 outside on each side (size 44).
  - `QuickLogButton.test.tsx`: `a hold counts up and logs the total once on release` (start → bubble `+1`; after 333 ms `+2`; after 8 more ticks `+10`; then 120 ms → `+11`; end(success) → `onCommit` once with 11, `onPress` never, bubble gone); `sliding off cancels for good` (update off the button, back on, end → no commit, bubble gone); `a cancelled gesture logs nothing` (end with `success` false, and finalize without end); `stops at max` (max 3 → stays `+3`); `stops when the app leaves the foreground` (AppState change to `background` → bubble gone, later end → no commit); `stops when it unmounts` (no commit, no timer left: `jest.getTimerCount()` 0); `a tap still presses once`; `no hold without the prop`; `offers Add an amount to screen readers` (`accessibilityActions` has `{ name: 'addAmount', label }`; `onAccessibilityAction` with it calls `onAddAmount`; none without `hold`); `ticks with a light haptic each count`.
- [ ] **Step 2: Run** `npx jest src/ui/__tests__/holdCount.test.ts src/ui/__tests__/QuickLogButton.test.tsx` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `Gesture.Pan().activateAfterLongPress(HOLD_START_MS).runOnJS(true)` around the button's `Animated.View` (`collapsable={false}`), enabled only with `hold`. A `setTimeout` chain raises the count, so the logged number is always the one shown. Bubble: `testID="hold-bubble"`, absolute, right edge `space.sm` left of the button, vertically centred, `primary` background, `radius.sm`, text `+N` in `onPrimary`, `numeric`, `pointerEvents="none"`, hidden from screen readers. No animation on the bubble. The latest `hold` callbacks are read at commit time (a re-render during a hold must not lose the count).
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Commit** `feat: quick-log button counts up while held`.

### Task 3: Hold to count on Today and Detail

**Files:**
- Modify: `src/features/home/{homeModel.ts,HabitCard.tsx}`, `src/features/logging/useLogAction.tsx`, `src/features/detail/{PeriodBox,DetailScreen}.tsx`, `src/i18n/en.ts`
- Modify docs: `MASTER.md` (Habit card row 1: hold and bubble)
- Test: `homeModel.test.ts`, `HomeScreen.test.tsx`, `DetailScreen.test.tsx`

**Interfaces:**
- Consumes: `QuickLogButton`'s `hold` (Task 2).
- Produces: `CardModel.canHold: boolean` (true only for count habits of any kind); `useLogAction` also returns `logCount(value: number): void`, which writes one log and shows the cut-down note once, like a tap.

- [ ] **Step 1: Write the failing tests.**
  - `homeModel.test.ts`: `only count habits can be held` (count build-up, cut-down, fixed true; check, minutes, money false).
  - `HomeScreen.test.tsx` (capture the pan callbacks): `holding a count card logs one entry with the total` (one log of 5 dated today); `holding a cut-down card logs once and shows its note once`; `a hold that ends after midnight logs on the new day`; `a hold whose habit was deleted logs nothing`; `the Add an amount action opens the amount sheet` (label `Add an amount for Push-ups`).
  - `DetailScreen.test.tsx`: `the Today box logs a held count once`; `the read-only Detail has no hold`.
- [ ] **Step 2: Run** `npx jest src/features/home src/features/detail` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `max` is `MAX_LOG_VALUE.count`. Copy `home.addAmountAction: 'Add an amount for {{name}}'`. On a deleted habit `logCount` does nothing.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Docs and checklist** section **Hold to count**: hold and release; sliding off; scrolling the list starting on the button; a call or Home button mid-hold; bubble readable for the first card under the tabs, at the largest font and in dark; fast past 10; one entry on Detail; cut-down note; yes/no, minutes and money unchanged; TalkBack action.
- [ ] **Step 6: Commit** `feat: hold a count habit's button to log many at once`.

### Task 4: Collapsible groups on Today

**Files:**
- Create: `src/features/home/GroupHeader.tsx`
- Modify: `src/features/home/{HomeScreen.tsx,homeTabs.ts}`, `src/state/store.ts`, `src/i18n/en.ts`
- Modify docs: `MASTER.md` (Section header on Home), `CLAUDE.md` (one clause: closed groups are a device-local setting, not exported)
- Test: `homeTabs.test.ts`, `HomeScreen.test.tsx`, `src/state/__tests__/store.test.ts`, `src/backup/__tests__/backupFile.test.ts`

**Interfaces:**
- Produces:
  - `homeTabs.ts`: `groupKey(period: Period, kind: Kind): string` → `'week:build_up'`.
  - Store: `closedGroups: readonly string[]`, `toggleGroup(period: Period, kind: Kind): void`, kept under the settings key `home.closedGroups` (not an `AppSettings` key). `createHabit`, and the action that makes an archived or finished habit active again, reopen that habit's group.
  - `GroupHeader({ title, trailing, closed, onToggle })`.

- [ ] **Step 1: Write the failing tests.**
  - `store.test.ts`: `remembers closed groups across a restart` (toggle, new store on the same repo, `init`); `toggling again opens it`; `ignores a stored value that is not a list of strings` (`'x'`, `[1]`, `{}` → `[]`); `a new habit opens its group` and leaves other closed groups closed; `restoring an archived habit opens its group`.
  - `backupFile.test.ts`: `closed groups stay out of the export and survive an import`.
  - `HomeScreen.test.tsx`: `closing a group hides its cards and keeps its heading` (heading is a button, label `Build up, 1 / 3 done`, `accessibilityState.expanded` false after the press, cards gone; press again → cards back); `a closed cut-down group says how many` (`2 habits`, one → `1 habit`; open → none); `each tab keeps its own`; `all groups closed still shows the headings` (no `No daily habits yet`); `a closed group still counts in the tab` (tab count unchanged); `a level-up in a closed group still shows its sheet`.
- [ ] **Step 2: Run** `npx jest src/features/home src/state src/backup` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `GroupHeader` looks like `SectionHeader` (`overline`, `inkMuted`) with a lucide `ChevronDown` before the trailing text, rotated to point right when closed (instant with reduced motion), 48dp target, ripple inside the list's width. A closed section has empty `data`; the gap between groups stays `space['2xl']` whether groups are open or closed. Copy `home.kindCount_one: '{{count}} habit'`, `home.kindCount_other: '{{count}} habits'`.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Docs and checklist** section **Groups**: close and open each group on each tab; remembered after a force-stop; a new habit in a closed group; all closed; a habit waiting for its finish choice inside a closed group (reopen to see it); spacing; TalkBack; remove animations.
- [ ] **Step 6: Commit** `feat: groups on Today can be closed`.

### Task 5: Undo and double-tap leftovers

**Files:**
- Modify: `src/features/logging/restoreEntries.ts`, `src/features/home/HomeScreen.tsx`, `src/features/detail/{DetailScreen,DaySheet}.tsx`
- Test: `restoreEntries.test.ts`, `HomeScreen.test.tsx`, `DetailScreen.test.tsx`, `DaySheet.test.tsx`

**Interfaces:**
- Produces: `restorable(bundles: AppState['bundles'], deleted: readonly DeletedEntry[]): DeletedEntry[]` — the entries `restoreEntries` would put back now; `restoreEntries` uses it.

- [ ] **Step 1: Write the failing tests.**
  - `restoreEntries.test.ts`: `restorable lists only what Undo can put back` (habit gone, already back, marked again → dropped; the rest kept in order); `asking changes nothing`.
  - `HomeScreen.test.tsx`: `the Undo notice goes away once the habit is marked again`, and `once its habit is deleted`; a plain notice (cut-down note) stays.
  - `DetailScreen.test.tsx`: same for marking again; `the notice counts only what it can restore` (delete A, mark C, delete B → `Entry deleted`); a non-check deletion's Undo is unchanged by new logs.
  - `DaySheet.test.tsx`: `a double tap on Mark done logs once` (the button's captured handler called twice in one render; daily, and weekly on a past week) and the sheet stays open.
- [ ] **Step 2: Run** `npx jest src/features` — Expected: the new tests FAIL (say if the double tap test already passes).
- [ ] **Step 3: Implement.** Screens show the notice only while `restorable(...)` is non-empty and use its length in the message. In `DaySheet`, marking a check habit first reads the live store: when the date's period already has a log, do nothing.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Undo**: undo then mark again → the notice leaves; Undo still works otherwise; fast double tap on Mark done logs once.
- [ ] **Step 6: Commit** `fix: Undo leaves when it can no longer work; Mark done logs once`.
