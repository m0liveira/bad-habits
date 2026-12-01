# Polish batch 4: Detail, Completed and the finish screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restart carries on the same habit; Detail gets a total card, a share card and a simpler day sheet; Completed gets full-card ripples and year groups; the finish choices move to the bottom.

**Architecture:** A `restored` decision after a `completed` one is a restart: `statusWindows` turns the completed stretch into a skipped window and lists the restart day, and `evaluate()` starts a new journey there. Everything else reads `HabitState` or is a pure view-model beside its screen. No schema, migration, backup-format or share-version change.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Zustand, Drizzle + expo-sqlite, i18next, `@gorhom/bottom-sheet` v5, Jest + RNTL v14 (async: `await` render and `fireEvent`).

**Spec:** `docs/superpowers/specs/2026-11-30-polish-round-design.md`, §2, §3 and "Batch 4 in detail" in §6 only.

App paths are relative to `bad-habits/`; `docs/` and `design-system/` are at the repo root.

## Global Constraints

- All `CLAUDE.md` rules: tokens only through `useTheme()` (no raw hex, no ad-hoc sizes); strings in `src/i18n/en.ts`; writes through the store/`Repository` in one transaction; `src/domain/` stays pure; `ConfirmDialog`, never `Alert`; dates are local `YYYY-MM-DD`, no millisecond math.
- The only engine rule change is the restart. No change to `src/data/schema.ts`, `drizzle/`, `BACKUP_FORMAT` or `SHARE_VERSION`; no new decision type; no new native module.
- Anti-goals: no log deleted or changed that the author didn't ask for; no cut-down bad thing shown as an achievement; kind copy, never shaming.
- A habit that never restarted must evaluate exactly as before (same `HabitState` for the same history).
- Graphify-first (`docs/HANDOFF.md` §1): query the graph before opening files, read narrowly, confirm with Grep. Keep it local; never commit `graphify-out/`. The graph lacks SQL and `tokens.json`.
- Reduced motion (`useMotion()`) and TalkBack for everything new. Colour is never the only sign.
- Create and edit files with Write/Edit, not scripts, heredocs or `printf`. Never commit `tsconfig.json` (Expo rewrites it) or `docs/HANDOFF.md` (git-ignored).
- Each task that changes what the author sees appends its section to `docs/verification/feat-polish-detail.md` (created in Task 3, indexed in `docs/verification/README.md`), each item with a **How** note in the style of `docs/verification/feat-polish-today.md`. JS reload only; a backup outside the app before anything that changes real habits; test habits, not real ones.
- Before each commit, in `bad-habits/`: `npm run typecheck && npm run lint && npm run format:check && npm test` green, and engine line coverage ≥ 95% in Tasks 1 and 2. Commit messages end with a `Co-Authored-By:` line naming the model that wrote them.

## Review Focus

1. A habit completed and restarted on the same day, or within the same week or month: it is active, at level 1, waits for no choice, and no log is lost. (Task 1)
2. A habit restarted, completed and restarted again, or archived and restored after a restart: gaps don't overlap wrongly and only the latest restart starts the current journey. (Task 1)
3. Restart tapped on an app that woke after midnight, or twice quickly: one `restored` decision, dated the real day. (Task 3)
4. A backup with a restarted habit exports, validates and imports, and last year's review still counts its completion and level-ups. (Tasks 2, 3)
5. A day-sheet Update where one of several fields is invalid: nothing is saved, the bad field says why, the sheet stays open. (Task 6)

---

### Task 1: Restart in the engine

**Files:**
- Modify: `src/domain/engine/{periodResults,evaluate,streak}.ts`
- Modify docs: `docs/superpowers/specs/2026-11-26-bad-habits-design.md` §5.5 and §5.7 (Completed = frozen until restarted; restart rules)
- Test: `src/domain/engine/__tests__/{periodResults,evaluate,streak}.test.ts`

**Interfaces:**
- Produces: `StatusWindows` gains `restartedOn: ISODate[]` (dates of `restored` decisions that ended a completed stretch, in order). `archived` also holds the completed stretches `[completed, restored)`, empty ones dropped; `completedOn` is null once restarted. `HabitState.startedOn` and `startTarget` describe the current journey (the latest restart day and that ladder's first step; else `createdOn` and the first ladder's first step); `cumulativeTotal` counts logs from `startedOn` on. New `HabitState.journeyPeriods: PeriodSummary[]`: the periods from the one holding `startedOn` on.

Rules for the period holding the latest restart day of that period: before it is judged, progress returns to level 1, counter 0 and not finished, with the revision and ladder in effect at its start; no level mapping from the old ladder; it is a warm-up. Streak state is untouched. `levelUpCount` keeps counting. For a fixed habit the finish period is found from logs dated on or after `startedOn`. `awaitingChoice` looks only at decisions made after the latest restart's `restored` decision (by `at`, then `seq`).

- [ ] **Step 1: Write the failing tests.**
  - `periodResults.test.ts`: `a restore after a completion is a restart` (completed 11-10, restored 11-20 → `completedOn` null, `restartedOn ['2026-11-20']`, window `[11-10, 11-20)`); `same-day completion and restart leaves no gap`; `completed, restarted, completed again` (`completedOn` the second date, one window); `two restarts`; `an archive restored after a restart is not a restart`; `a plain archive and restore has no restart`.
  - `evaluate.test.ts`, for day, week and month, build-up unless said: `a restarted habit is active at level 1 of the new goal` (`current` not null, `levelIndex` 0, `counter` 0, `finishReached` and `awaitingFinishChoice` false); `the same goal again starts over too`; `the completed stretch is skipped and the restart period is a warm-up`; `the streak carries over the gap and best is kept`; `level-ups before the restart still count`; `old logs stay in the periods' totals`; `startedOn and startTarget are the new journey's`; `it can level up and finish again, and waits for a choice again` (with an older `level_up_goal` and `keep_guarding` decision present); cut-down: `starts at the new baseline's first level`; fixed until: `the total counts from the restart day`, `finishes again in the restart month even with an old level-up decision that month`; `same-day restart` and `restart in the week it was completed` (Review Focus 1); `restart, complete, restart` and `archive after a restart` (Review Focus 2); `a habit that never restarted is unchanged` (three existing histories compared field by field with a literal snapshot taken before the change, `journeyPeriods` equal to `periods`).
  - `streak.test.ts`: `cumulativeTotal` with a start date.
- [ ] **Step 2: Run** `npx jest src/domain/engine` — Expected: the new tests FAIL, the rest pass.
- [ ] **Step 3: Implement.** `cumulativeTotal(logs, upTo, from?)`. Keep `evaluate()` readable: the restart reset is a small named helper.
- [ ] **Step 4: Run** the same tests, `npx cross-env TZ=America/Sao_Paulo npx jest src/domain`, the same with `Europe/Lisbon`, then the full check with `npm test -- --coverage` — Expected: PASS, engine lines ≥ 95%.
- [ ] **Step 5: Commit** `feat: the engine restarts a completed habit as a new journey`.

### Task 2: Journeys in the recap, moments and Completed text

**Files:**
- Modify: `src/domain/recap.ts`, `src/features/moments/momentsModel.ts`, and any reader of `startedOn`, `startTarget`, `cumulativeTotal` or `statusWindows` that Grep shows to assume one journey (`completedModel.ts`, `Journey.tsx`, `homeModel.ts`, `initialDraft.ts`, `sharePayload.ts`)
- Test: `recap.test.ts`, `momentsModel.test.ts`, `completedModel.test.ts`, `homeModel.test.ts`

**Interfaces:**
- Consumes: `restartedOn`, `journeyPeriods`, the journey meaning of `startedOn`, `startTarget`, `cumulativeTotal` (Task 1).
- Produces: `journeySummary` uses `journeyPeriods` for the finish period; `growthOf` measures within one journey and picks the best.

- [ ] **Step 1: Write the failing tests.**
  - `recap.test.ts`: `a year keeps its completion and level-ups after a restart the next year` (build the recap of the first year before and after the restart decision: equal); `growth is measured inside a journey` (6 → 30 then restarted at 6 in the same year reads from 6 to 30, never 6 to 6); `same-day restart growth`; `the gap adds no misses, days or comebacks`.
  - `momentsModel.test.ts`: `the second finish is summed up from the restart` (start target, start date and days of the second journey).
  - `completedModel.test.ts`: `shows the latest journey` (completed twice).
  - `homeModel.test.ts`: `an until habit's percentage counts from the restart`.
- [ ] **Step 2: Run** the four files — Expected: the new tests FAIL (name any that pass already).
- [ ] **Step 3: Implement.** The share draft stays a fresh start from the revision in effect after a restart (its start percent and baseline come from the first revision of the current journey, not `revisions[0]`); add that to `sharePayload.test.ts`.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Commit** `feat: reviews and summaries follow the current journey`.

### Task 3: Restart from Completed

**Files:**
- Modify: `src/state/store.ts`, `src/features/habitForm/{HabitFormScreen.tsx,initialDraft.ts}`, `app/habit/new.tsx`, `src/i18n/en.ts`
- Modify docs: `CLAUDE.md` (the store/engine lines that say a completed habit stays frozen or restart creates one, if any), `MASTER.md` (restart form)
- Create: `docs/verification/feat-polish-detail.md`; Modify: `docs/verification/README.md`
- Test: `store.test.ts`, `store.sqlite.test.ts`, `HabitFormScreen.test.tsx`, `backupFile.test.ts`

**Interfaces:**
- Produces: store `restartHabit(habitId: string, draft: HabitDraft): void` — refreshes today, throws unless the habit is completed, then in one transaction adds the `restored` decision, sets status active and the editable meta (not the name), adds a revision (`draftToRevisionFields(draft)`, `startTarget: null`, effective from the current period's start) and upserts the reminder; then resets `finishSeen` and reopens the habit's group (neither may fail the restart). `restartDraft` pre-fills from the revision in effect, without `startTarget`.

- [ ] **Step 1: Write the failing tests.**
  - `store.test.ts`: `restart carries on the same habit` (same id, no second habit, all logs and old decisions kept, one new `restored` decision, status active, level 1 of the new goal); `keeps the name whatever the draft says`; `refuses a habit that is not completed`; `restarts on the real day after midnight`; `writes nothing when the transaction fails` and `still restarts when remembering the group or the finish fails`; `pre-fills the last goal, not the first`.
  - `store.sqlite.test.ts`: `a restarted habit survives a reload`.
  - `backupFile.test.ts`: `a restarted habit exports and imports unchanged`.
  - `HabitFormScreen.test.tsx`: `restart locks the name and the kind, measure and period` (name shown read-only with a spoken label, not editable); `saving a restart goes to Today with the habit back` (router replaced with `/`); `a double Save restarts once`; `title reads Restart habit`.
- [ ] **Step 2: Run** `npx jest src/state src/features/habitForm src/backup` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Read-only name uses the same look and caption as the locked pickers. Copy `form.restartTitle: 'Restart habit'`.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** (title, README setup link, JS reload only, backup warning) section **Restart**: complete a test habit, restart it with the same and with another goal; history, best streak and calendar kept, gap greyed; level 1; gone from Completed; reminder works; name locked; same-day restart; complete it again; export and restore a backup with it.
- [ ] **Step 6: Commit** `feat: restart carries on the same habit`.

### Task 4: Completed cards and years

**Files:**
- Move: `src/features/home/GroupHeader.tsx` → `src/ui/GroupHeader.tsx` (with its test)
- Modify: `src/features/completed/{CompletedScreen.tsx,completedModel.ts}`, `src/state/{homeGroups,store}.ts`, `src/features/home/HomeScreen.tsx`, `src/i18n/en.ts`, `MASTER.md`
- Test: `CompletedScreen.test.tsx`, `completedModel.test.ts`, `store.test.ts`

**Interfaces:**
- Produces: `toggleGroup(key: string): void` (Home passes `groupKey(...)`); `yearGroupKey(tab: 'finished' | 'archived', year: number): string` → `'finished:2026'` in `homeGroups.ts`. `completedModel.ts`: `shelfYears(items: { id: string; on: ISODate }[]): { year: number; ids: string[] }[]`, newest year first, newest day first inside, ties in the given order; `shelvedOn(habit, decisions, tab): ISODate` (the last `completed` or `archived` decision, else `createdOn`).

- [ ] **Step 1: Write the failing tests.**
  - `completedModel.test.ts`: `groups by year, newest first`; `uses the latest completion` (completed twice); `falls back to the creation day`.
  - `CompletedScreen.test.tsx`: `the whole card opens the habit` (one press target with the name, journey and why in its label; the button beside it is separate and does not open the habit); `years are headings that close and open` (label `2026, 2 habits`, expanded state); `a closed year is remembered` (new store on the same repo) and `each tab keeps its own`; `all years closed keeps the headings`.
  - `store.test.ts`: `toggleGroup` by key; Home's keys still work.
- [ ] **Step 2: Run** `npx jest src/features/completed src/features/home src/state` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Follow Home's card pattern: the card is the pressable and the button is a sibling laid over it, so screen readers reach both and the button's ripple doesn't trigger the card's. The button must not cover text at 1.3x font or on a 320dp screen.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Completed**: ripple on finished and archived cards in light and dark; Restart and Restore don't open the habit; years close, open and are remembered; large font; TalkBack.
- [ ] **Step 6: Commit** `feat: completed habits in year groups with full-card ripples`.

### Task 5: Detail: total, share, edit, archive

**Files:**
- Create: `src/features/detail/{totalModel.ts,TotalCard.tsx,ShareCard.tsx}`
- Modify: `src/features/detail/DetailScreen.tsx`, `src/features/habitForm/HabitFormScreen.tsx`, `src/lib/format.ts` only if grouping is missing, `src/i18n/en.ts`, `MASTER.md`
- Test: `src/features/detail/__tests__/totalModel.test.ts`, `DetailScreen.test.tsx`, `HabitFormScreen.test.tsx`

**Interfaces:**
- Produces: `totalModel(a: { habit: Habit; state: HabitState; revisions: Revision[]; logs: LogEntry[]; currency; t }): { value: string; caption: string } | null` (null at zero).

- [ ] **Step 1: Write the failing tests.**
  - `totalModel.test.ts`: `sums every log of a build-up or fixed habit, across journeys` (minutes 1500 → `1,500 min`, caption `since Nov 5`); money `€5,000`; count `1 page` and `1,200 pages`; yes/no `1 time` and `42 times`; `nothing yet is null`; cut-down: `what was avoided over closed periods` (baseline 5, days logged 2, none, 7 → 3 + 5 + 0 = `8 fewer cigarettes`, caption `compared with when you started`); one → `1 fewer cigarette`; minutes `120 min less`; money `€900 not spent`; `today, warm-up and paused periods don't count`; `uses the baseline in effect then` (a revision mid-way); `weekly compares whole weeks`; `over the starting amount every time is null`.
  - `DetailScreen.test.tsx`: `the total card sits before History`, `hidden at zero`, shown on a completed habit; `Share is a card at the end and not in the header` and opens the share sheet; `no share card for an archived habit`; `Edit uses the heading size`.
  - `HabitFormScreen.test.tsx`: `archive asks first` (dialog; Cancel keeps it active; Archive archives and leaves; confirm is not destructive; a double press archives once).
- [ ] **Step 2: Run** `npx jest src/features/detail src/features/habitForm` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Copy: `detail.total: 'Total'`, `totalSince: 'since {{date}}'` (with the year when it isn't this one), `totalTimes_one: '{{count}} time'`, `totalTimes_other: '{{value}} times'`, `avoidedFewer: '{{amount}} fewer'` with the unit after it when there is one, `avoidedLess: '{{amount}} less'`, `avoidedMoney: '{{amount}} not spent'`, `avoidedCaption: 'compared with when you started'`; `share.card: 'Share this habit'`; `form.archiveTitle: 'Archive this habit?'`, `form.archiveBody: 'It leaves Today and keeps its history. You can restore it from Completed, under Archived.'`.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** sections **Total**, **Share and Edit**, **Archive**.
- [ ] **Step 6: Commit** `feat: Detail shows its total; share card; archive asks first`.

### Task 6: One Update in the day sheet

**Files:**
- Create: `src/features/detail/DayEntryField.tsx`
- Modify: `src/features/detail/DaySheet.tsx`, `src/ui/useKeepInView.ts` (prune rows that unmount), `src/i18n/en.ts`
- Test: `DaySheet.test.tsx`, `useKeepInView.test.tsx`

**Interfaces:**
- Produces: `DayEntryField({ entry, measure, currency, unit, unitOne, label, text, error, input, onChangeText, onDelete, onFocusChange })` — controlled, saves nothing itself. `DayEntryRow` stays as it is for the Today box.

- [ ] **Step 1: Write the failing tests** in `DaySheet.test.tsx` (replace those pinning save-on-blur and the add field on a day with entries): `a day with entries has no add field`; `Update saves every changed entry and closes`; `an unchanged Update closes and writes nothing`; `one invalid field saves nothing and says why` (two entries); `closing without Update discards the typing` (reopen shows the stored value); `deleting one entry keeps the other's typing`, and deleting the last shows the add field; `an entry deleted elsewhere is skipped`; `a double press saves once`; `a day without entries adds one as before`; `money in cents` (12.50 → 1250); `the cap is refused` with its message; yes/no tests untouched. `useKeepInView.test.tsx`: `forgets a row that unmounts`.
- [ ] **Step 2: Run** `npx jest src/features/detail/__tests__/DaySheet.test.tsx src/ui/__tests__/useKeepInView.test.tsx` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Validate all fields with `readLogAmount` before any write. Blur never saves. Copy `day.update: 'Update'`. The field in focus stays above the keyboard as today.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Day sheet**: one and several entries, invalid value, discard, bin and Undo, empty day, keyboard at 1.3x font.
- [ ] **Step 6: Commit** `feat: the day sheet edits entries with one Update`.

### Task 7: Finish layout and leftovers

**Files:**
- Modify: `src/features/moments/FinishScreen.tsx`, `src/features/logging/useLogAction.tsx`, `src/features/detail/DetailScreen.tsx`, `src/features/home/HomeScreen.tsx`, `MASTER.md`
- Create: `src/features/logging/useDeletedNotice.ts`
- Test: `FinishScreen.test.tsx`, `DetailScreen.test.tsx`, `HomeScreen.test.tsx`, `useLogAction.test.tsx`

**Interfaces:**
- Produces: `useLogAction`'s `opts` takes `onNotice?(message: string): void` and loses `aboveNavBar`; without a host the screen owns the one snackbar. `recordLog` returns `t('day.cannotLog')` instead of throwing on a `RangeError`. `useDeletedNotice` shares the notice state and the pruning that Home and Detail repeat.

- [ ] **Step 1: Write the failing tests.**
  - `FinishScreen.test.tsx`: `the choices fill to the bottom` (the scroll content grows to the viewport and the choices block is pushed to its end; every kind); the order on screen is title, journey, why, staircase, choices.
  - `useLogAction.test.tsx` / `HomeScreen.test.tsx`: `a log that isn't allowed shows a kind message` (tap, hold and amount sheet, habit created "tomorrow" after the clock moved back; nothing written, nothing thrown); any other error still throws.
  - `DetailScreen.test.tsx`: `only one snackbar at a time` (a cut-down note then a deletion, and the reverse; the newest wins); `the cut-down note still shows`; the undo tests stay green.
- [ ] **Step 2: Run** `npx jest src/features` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `contentContainerStyle` gets `flexGrow: 1`, the choices block `marginTop: 'auto'`. Behaviour of Undo, pruning and timers unchanged.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** sections **Finish** (each kind, keyboard over the goal field, large font scrolls) and **Notices**.
- [ ] **Step 6: Commit** `feat: finish choices at the bottom; one notice at a time on Detail`.
