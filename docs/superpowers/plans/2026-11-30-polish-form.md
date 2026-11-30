# Polish batch 2: habit form and yes/no habits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Yes/no habits become target-free, endless, daily/weekly/monthly and tap-to-undo; the habit form gets its icon, placeholder and tooltip fixes.

**Architecture:** A pure `src/domain/yesNo.ts` holds the yes/no rule (which logs belong to a date's period); the card, Detail and the day sheet use it. The yes/no goal (target 1, endless) is enforced where a draft becomes a revision, so the draft itself never needs rewriting when the measure changes. No engine, schema, migration, backup-format or share-version change.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Zustand, i18next, Jest + RNTL v14 (async: `await` render and `fireEvent`).

**Spec:** `docs/superpowers/specs/2026-11-30-polish-round-design.md`, §2, §3 and "Batch 2 in detail" in §6 only.

App paths are relative to `bad-habits/`; `docs/` and `design-system/` are at the repo root.

## Global Constraints

- All `CLAUDE.md` rules: tokens only through `useTheme()` (no raw hex, no ad-hoc sizes); strings in `src/i18n/en.ts`; writes through the store/`Repository`; `src/domain/` stays pure; `ConfirmDialog`, never `Alert`.
- No change to `src/domain/engine/`, `src/data/schema.ts`, `drizzle/`, `BACKUP_FORMAT` or `SHARE_VERSION`; no new native module.
- Graphify-first (`docs/HANDOFF.md` §1): query the graph (`graphify query`, `graphify affected`) before opening files, read narrowly, confirm with Grep before claiming nothing else uses something. Keep it local; never commit `graphify-out/`. The graph lacks SQL and `tokens.json`.
- Kind copy, never shaming. TalkBack gets every state.
- Never commit `tsconfig.json`; Expo rewrites it. Never commit `docs/HANDOFF.md` (git-ignored).
- Each task that changes what the author sees appends its section to `docs/verification/feat-polish-form.md` (created in Task 1, indexed in `docs/verification/README.md`), each item with a **How** note in the style of `docs/verification/feat-polish-fixes.md`. JS reload only, no new build.
- Before each commit, in `bad-habits/`: `npm run typecheck && npm run lint && npm run format:check && npm test` green. Commit messages end with a `Co-Authored-By:` line naming the model that wrote them.

## Review Focus

1. The app wakes after midnight still holding yesterday, and a yes/no habit done yesterday is tapped: it must mark today, never delete yesterday's log. (Task 2)
2. Undo, mark again, then press Undo on the still-visible notice: the period must not end up with two logs. (Task 2)
3. Undo notice pressed after its habit was deleted: nothing happens, no crash. (Task 2)
4. A draft whose hidden target is empty, 0 or huge, or whose hidden final total is bad, is switched to Yes/No: it must save; switched back, the typed values are still there and judged. (Task 1)
5. A week that crosses a month end, and a `weekStart` of Sunday: a log on either side still counts as the same week. (Task 2)

---

### Task 1: Yes/no goal in the form

**Files:**
- Modify: `src/domain/habitForm.ts`, `src/features/habitForm/{KindMeasurePeriod,KindFields,PreviewBox}.tsx`, `src/features/habitForm/useHabitForm.ts`, `src/i18n/en.ts`
- Modify docs: `docs/superpowers/specs/2026-11-26-bad-habits-design.md` (the line(s) saying yes/no is daily only or has a target; Grep "check", "Yes/No")
- Create: `docs/verification/feat-polish-form.md`; Modify: `docs/verification/README.md`
- Test: `src/domain/__tests__/habitForm.test.ts`, `src/features/habitForm/__tests__/HabitFormScreen.test.tsx`, `src/state/__tests__/store.test.ts`

**Interfaces:**
- Produces: `PERIODS: readonly Period[]` (`['day','week','month']`) exported from `habitForm.ts`, replacing `allowedPeriods` (removed; every measure fits every period). `draftToRevisionFields(d)` returns `target: 1, finalTotal: null, endless: true` whenever `d.measure === 'check'`.

- [ ] **Step 1: Write the failing tests.** Replace the two "daily only" tests (`restricts check to daily`; `limits fixed yes/no habits to a daily period`) and the weekly-check `comboNotAllowed` assertion.
  - `habitForm.test.ts`:
    - `a yes/no habit may be weekly or monthly`: `validateDraft({ ...fixedBase, measure: 'check', period })` is free of `period`, `target`, `finalTotal` errors for `'day'`, `'week'`, `'month'`.
    - `ignores the hidden goal of a yes/no habit`: with `measure: 'check', endless: false` and each of `target: undefined`, `target: 0`, `target: 10_000_000`, `target: 5, finalTotal: 2` → no `target`/`finalTotal` error.
    - `saves a yes/no habit as once per period, endless`: `draftToRevisionFields({ ...fixedBase, measure: 'check', target: 7, finalTotal: 30, endless: false })` matches `{ target: 1, finalTotal: null, endless: true }`.
    - `judges the goal again once the measure changes back`: the same draft with `measure: 'count'` and `target: 0` → `target: 'targetPositive'`.
  - `HabitFormScreen.test.tsx`:
    - `offers day, week and month for a yes/no habit, with no target and no until choice`: Fixed → Yes/No → `Day`, `Week`, `Month` present; `queryByLabelText` null for `Target`, `Until when`, `Final total`.
    - `creates a weekly yes/no habit`: name "Call mum", Fixed, Yes/No, Week, Save → stored habit `{ measure: 'check', period: 'week' }` and revision `{ target: 1, endless: true, finalTotal: null }` (pick an icon too; Task 4 removes that need).
    - `previews a yes/no habit`: Week → texts `Once a week` and `No end date.`; Day → `Once a day`; Month → `Once a month`.
    - `keeps a typed target when switching to Yes/No and back`: Fixed, Count, Target `5`, Yes/No, Count → the Target field shows `5`.
  - `store.test.ts`: `an old yes/no habit becomes once, endless when saved`: a check habit with revision `{ target: 3, finalTotal: 30, endless: false }` and two logs; `updateHabit` with its edit draft → revision in effect `{ target: 1, finalTotal: null, endless: true }`, both logs still there.
- [ ] **Step 2: Run** `npx jest src/domain/__tests__/habitForm.test.ts src/features/habitForm src/state/__tests__/store.test.ts` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `validateDraft`: for `measure === 'check'` skip the fixed-kind goal checks and the `goalTooLarge` loop. `draftToRevisionFields`: as in Interfaces. Do not rewrite `target`/`finalTotal`/`endless` in the draft or in `normalize`. `KindFields` returns `null` for check. `PreviewBox`: for check, lines are `t('form.onceDay' | 'form.onceWeek' | 'form.onceMonth')` then `t('form.previewEndless')`. Copy: `onceDay: 'Once a day'`, `onceWeek: 'Once a week'`, `onceMonth: 'Once a month'`.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Docs and checklist.** Update the main spec's rule to "yes/no: once per day, week or month; always endless". Create the checklist (title, link to README setup, "JS reload only") with a **Yes/no form** section: weekly and monthly can be made; no target or until; an old yes/no habit opens, saves and keeps its history. Add the README row. If the author has an old yes/no habit with a target above 1 or an end date, the item must say it converts on save.
- [ ] **Step 6: Commit** `feat: yes/no habits are once per day, week or month, and endless`.

### Task 2: Tap to mark, tap again to undo

**Files:**
- Create: `src/domain/yesNo.ts`, `src/domain/__tests__/yesNo.test.ts`, `src/features/logging/restoreEntries.ts`
- Modify: `src/features/home/{homeModel.ts,HomeScreen.tsx}`, `src/features/logging/useLogAction.tsx`, `src/features/detail/DetailScreen.tsx`, `src/i18n/en.ts`
- Test: `homeModel.test.ts`, `HomeScreen.test.tsx`, `DetailScreen.test.tsx`

**Interfaces:**
- Produces:
  - `yesNo.ts`: `periodLogs(habit: Pick<Habit, 'period' | 'weekStart'>, logs: readonly LogEntry[], date: ISODate): LogEntry[]` — the logs dated in the period holding `date` (uses `periodRangeFor`).
  - `homeModel.ts`: `QuickLogPlan = { kind: 'log'; value: number } | { kind: 'amount' } | { kind: 'undo' }` (`'none'` is gone). Check habits of every period use the `'done'` action: not done → `{ kind: 'log', value: 1 }`, done → `{ kind: 'undo' }`.
  - `LogHost` gains `onDeleted(entries: LogEntry[]): void`; `useLogAction`'s `opts` gains `onDeleted?(entries: LogEntry[]): void` for a screen without a host.
  - `restoreEntries(store: StoreApi<AppState>, entries: readonly LogEntry[]): void` — restores each entry in order; skips one whose habit is gone, and one of a check habit whose period already has a log.

- [ ] **Step 1: Write the failing tests.**
  - `yesNo.test.ts`: `finds the logs of the date's day, week or month` (one case per period, with a log just outside each end excluded); `a week crosses a month end` (`weekStart: 1`, log `2026-11-30`, date `2026-12-02` → found); `follows a Sunday week start` (`weekStart: 0`, log `2026-11-29`, date `2026-11-30` → found; with `weekStart: 1` → not found).
  - `homeModel.test.ts` (replace the two tests pinning `none` and the weekly `log 1` behaviour): `undoes a met yes/no habit` for day, week, month → `{ kind: 'undo' }`; also on its restore day; `a yes/no card never falls behind`: weekly and monthly, unlogged on a late day of the period → `bar.pace` undefined, `bar.tone` `'onPace'`, `leftText` `''`; done → `progressText` `'Completed'`, `leftText` `''`; `names the action for screen readers`: `'Mark Run done this week.'`, done `'Undo Run for this week.'`, daily `'Mark Floss done today.'` / `'Undo Floss for today.'`, monthly with `this month`.
  - `HomeScreen.test.tsx` (replace `logs a daily check habit once even when pressed twice`): `a second tap undoes a yes/no habit and Undo restores the same entry` (the restored entry has the original `id` and `date`); `undoes a weekly yes/no habit logged on an earlier day` (logged Tuesday, today Thursday: one tap → no logs, text `Entry deleted`; Undo → the Tuesday entry is back); `never deletes yesterday's log after midnight` (daily habit done on the 26th, clock moved to the 27th without a refresh, tap → both the 26th and the 27th are logged); `Undo after marking again adds no second log`; `Undo after the habit was deleted does nothing`.
  - `DetailScreen.test.tsx`: `the Today box toggles a yes/no habit and offers Undo` with only one snackbar on screen; `marking and undoing twice still says one entry` (text `Entry deleted`, not `2 entries deleted`).
- [ ] **Step 2: Run** `npx jest src/domain/__tests__/yesNo.test.ts src/features/home src/features/detail` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** In `quickLog`, call `store.getState().refreshToday()` before reading state. On `undo`: delete every log of `periodLogs(habit, logs, today)` and report them through `host.onDeleted` or `opts.onDeleted`. Home's one snackbar shows either a plain notice or a deleted notice (`day.entriesDeleted`, action `day.undo` → `restoreEntries`). Detail passes its `onDeleted` in `opts` and uses `restoreEntries` in its Undo; for a check habit its `onDeleted` replaces the held entries instead of adding to them. An old habit with a target above 1 keeps marking until met, then undo removes all of the period's logs. Copy: `home.logDone: 'Mark {{name}} done {{when}}.'`, `home.undoDone: 'Undo {{name}} for {{when}}.'`; the other two log labels stay.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Tap and undo**: daily, weekly (undo on a later day, then Undo puts the original day back), monthly, Detail box, TalkBack labels, no pace mark, a notification's Done action on a weekly habit logs once and does nothing the second time.
- [ ] **Step 6: Commit** `feat: tap a yes/no habit again to undo it`.

### Task 3: Calendar and day sheet for weekly and monthly yes/no

**Files:**
- Modify: `src/features/detail/{calendarModel.ts,CalendarCell.tsx,DaySheet.tsx}`, `src/i18n/en.ts`
- Test: `calendarModel.test.ts`, `DaySheet.test.tsx`

**Interfaces:**
- Consumes: `periodLogs` (Task 2).
- Produces: `DayCell.checked: boolean` — true only for a check habit with `period !== 'day'` on a day with a log (also in a warm-up or skipped period).

- [ ] **Step 1: Write the failing tests.**
  - `calendarModel.test.ts`: `checks the logged day of a weekly or monthly yes/no habit` (only that day is `checked`); `keeps the daily yes/no and weekly count looks` (`checked` false).
  - `DaySheet.test.tsx` (the helper must allow a revision override; fixed check, weekly, today Thursday 2026-11-26, log on Tuesday 2026-11-24): `the logged day shows the check mark` (`icon-day-check` inside `day-2026-11-24`, none in `day-2026-11-25`); `another day of a done week says when it was done` (open the 25th: text `Done on Tuesday`, button `Undo done`, no `Mark done`, no `Nothing logged on this day yet.`); `undoing there removes the log of the other day` (press → no logs, `Entry deleted` offered); `the logged day itself shows only Undo done` (no `Done on`); `a day of another week can be marked` (open the 17th: `Mark done` adds a log on the 17th); `a monthly habit names the date` (log on the 3rd, open the 10th: `Done on November 3`).
- [ ] **Step 2: Run** `npx jest src/features/detail` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `CalendarCell`: when `checked`, draw lucide `Check` (`testID="icon-day-check"`, `size={space.md}`, `strokeWidth={2}`, `colors.primary`) in place of the small dot. `DaySheet` for check: `done = periodLogs(habit, logs, date)`; button and removal use `done`; the "Done on" line shows when none of `done` is dated `date`, naming the latest one. Copy: `day.doneOn: 'Done on {{date}}'`; week → weekday long, month → month long + day, through `formatISODate`. Non-check habits are unchanged.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Calendar** (✓ on the tapped day in light and dark, the day sheet on another day, undo there, first partial week).
- [ ] **Step 6: Commit** `feat: show and undo weekly and monthly yes/no marks in the calendar`.

### Task 4: Icon picker

**Files:**
- Modify: `src/features/habitForm/IconPicker.tsx`, `src/features/habitForm/HabitFormScreen.tsx`, `src/domain/habitForm.ts`, `src/i18n/en.ts`; `CLAUDE.md` ("`'unknown'` until one is picked" → a valid choice, the default)
- Test: `IconPicker.test.tsx`, `habitForm.test.ts`, `HabitFormScreen.test.tsx`

**Interfaces:**
- Produces: `iconColumns(width: number): number` exported from `IconPicker.tsx`: `max(3, floor((width + gap) / (TILE + gap)))` with `gap = space.sm`; 6 before the first layout. The `error` prop, `errors.icon` and `iconRequired` are removed.

- [ ] **Step 1: Write the failing tests.**
  - `habitForm.test.ts`: replace the two `iconRequired` assertions with `the question mark is a valid icon` (`validateDraft({ ...read30, icon: 'unknown' })` equals `{}`).
  - `HabitFormScreen.test.tsx`: `saves with the question mark icon` (no icon picked → saved with `icon: 'unknown'`; the Icon label has no `, required`). Drop icon taps other tests needed only to save.
  - `IconPicker.test.tsx`: `iconColumns` gives 6 for 332, 5 for 300, 3 for 40; `the question mark is always the first tile` (radio named `Question mark`, with `unknown` and with `dog` chosen, closed and open); `pressing it picks it` (`onChange('unknown')`); `closed is one line ending with More` (layout width 332 on `icon-first-row`: 6 children, the last named `More`); `open keeps that line and lists the rest below` (first row still 6 ending in `More`; every key of `HABIT_ICON_KEYS` appears exactly once across both); `nothing moves while open` (open, pick a key from below: first row keys unchanged); `a chosen icon outside the suggestions shows on the closed line`.
- [ ] **Step 2: Run** `npx jest src/features/habitForm src/domain/__tests__/habitForm.test.ts` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** First row (`testID="icon-first-row"`, measured with `onLayout`, no wrap): `unknown`, then `columns - 2` keys from `rowFor`, then More. `rowFor(name, value, count)` takes the count and tops up from `HABIT_ICON_KEYS` when suggestions run out. Opening freezes the first row until it closes or the column count changes. A value that is no known key shows `unknown` as chosen. Copy: `icons.unknown: 'Question mark'` (Grep other users of that string first).
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Icons** (one line closed at default and largest Display size, "?" first and saves without error, open and pick, TalkBack radio names).
- [ ] **Step 6: Commit** `feat: question mark icon is a choice; icon picker closes to one line`.

### Task 5: Placeholders, tooltip and unit leftovers

**Files:**
- Modify: `src/features/habitForm/KindFields.tsx`, `src/i18n/en.ts`, `src/domain/{habitForm.ts,units.ts}`, `src/features/share/sharePayload.ts`, `src/lib/format.ts`
- Test: `HabitFormScreen.test.tsx`, `habitForm.test.ts`, `sharePayload.test.ts`, `format.test.ts`

**Interfaces:**
- Produces: `draftUnitOne(h: { unit?: string | null; unitOne?: string | null }): string` — the trimmed `unitOne`, or `singularOf(unit ?? '')` when it is blank, null or missing. The only place with that fallback; `sharePayload.ts` and `unitName` in `format.ts` use it. New `DraftErrorKey` `'unitOneRequired'`.

- [ ] **Step 1: Write the failing tests.**
  - `HabitFormScreen.test.tsx`: `shows an example for each amount` (table: Final goal minutes `e.g. 30`, count `e.g. 20`, money `e.g. 50`; Current amount `e.g. 120`, `e.g. 10`, `e.g. 60`; Target `e.g. 20`, `e.g. 3`, `e.g. 50`; Final total `e.g. 1000`, `e.g. 100`, `e.g. 1000`; found with `getByPlaceholderText`); `unit fields say e.g.` (`e.g. pages`, `e.g. page`); `the start bubble uses the palette green` (`start-bubble-box` background equals the theme's `primary`, its text colour `onPrimary`); `a habit with a blank singular opens filled from the rule and follows the plural` (stored `unit: 'pages', unitOne: ''` → field `page`; change Unit (many) to `cups` → `cup`).
  - `habitForm.test.ts`: a blank singular on a count habit → `unitOne: 'unitOneRequired'`; a blank plural stays `unit: 'unitRequired'`.
  - `sharePayload.test.ts`: a link whose `unitOne` is `''` with unit `pages` reads as `page`; one with none reads as `page`.
  - `format.test.ts`: `unitName(1, 'pages', '  ')` is `page`.
- [ ] **Step 2: Run** `npx jest src/features/habitForm src/features/share src/domain src/lib` — Expected: the new tests FAIL (some `format` cases may already pass; say which).
- [ ] **Step 3: Implement.** Placeholder keys `form.examples.<field>.<measure>`; Limit has none (it is prefilled with 0). Bubble box and arrow `colors.primary`, text `onPrimary`. `errors.unitOneRequired: 'Say what one of them is, like page.'`
- [ ] **Step 4: Run** the same tests, the full check, and `python design-system/bad-habits/contrast.py` from the repo root — Expected: PASS.
- [ ] **Step 5: Docs and checklist.** Add `src/domain/yesNo.ts` (one line) to `CLAUDE.md`'s `src/domain/` entry. Checklist section **Form text** (examples per measure, tooltip in light and dark, blank singular error).
- [ ] **Step 6: Commit** `feat: amount examples, green start tooltip and unit leftovers`.
