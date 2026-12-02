# Pre-APK fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden backup import against hostile files, keep the Finish pop inside the screen, and make Home's tab switches instant.

**Architecture:** Import validation grows in `src/backup/backupFile.ts` with the habit form's rules plus caps on dates, text and ids; the engine's ladder builders get a guard so no input can loop forever. `Staircase` pops on `scaleY` from the bottom. Home renders one list per visited tab and hides the inactive ones.

**Tech Stack:** Expo SDK 58, React Native, TypeScript strict, Reanimated 4.7, Jest (jest-expo) + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-12-02-pre-apk-fixes-design.md`

All app paths are under `bad-habits/`; run npm/npx commands there.

## Global Constraints

- Never refuse a backup the app itself could have written: every rule must accept the app's own output (the mockup backup `mockBackup()` from `src/dev/mockData.ts`, `snapshot()` round trips, existing backup tests, the safety copy restore at `backupService.ts:177`).
- A refused file returns `{ ok: false, reason: 'invalid' }` like any other invalid file; no new reasons, no new strings, `BACKUP_FORMAT` and the file shape unchanged.
- `src/domain/` stays pure (no React/RN/Expo imports).
- Reduced motion: unchanged (no pop).
- RNTL v14: `render`, `fireEvent`, `act` are awaited. Keep every existing test passing.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.

## Review Focus

1. **The author's real backup must still import.** Anything the app writes (UUID ids, `mock-` ids, level-up revisions whose `startTarget` is the old target, cut-down revisions after keep guarding, archived and restored habits) passes. Pinned in Task 1 (mockup backup and snapshot round trip pass).
2. **"Restore previous data" re-parses the copy** (`backupService.ts:177`): it must pass the same rules. Pinned by Task 1's round trip.
3. **Import day near a date edge:** a log dated today, or a backup made on a phone whose clock is a few months ahead, still imports. Pinned in Task 1.
4. **Hidden tab lists stay correct:** a log, delete, edit or group toggle while another tab is hidden shows correctly when you switch back. Pinned in Task 3.
5. **The Undo notice, level-up sheet and amount sheet** are Home-level, not per tab: they appear once, whatever the tab. Pinned in Task 3.

---

### Task 1: Import validation and the engine guard

**Files:**
- Modify: `src/domain/engine/ladder.ts`, `src/backup/backupFile.ts`, `src/backup/backupService.ts` (pass the import day)
- Test: `src/domain/engine/__tests__/ladder.test.ts`, `src/backup/__tests__/backupFile.test.ts`

**Interfaces:**
- Produces: `parseBackup(text: string, today?: ISODate): ParseResult`; `today` defaults to the device's local date (use the app's existing local-date helper). `backupService` passes nothing new unless it already holds a `today`.
- Constants in `backupFile.ts`: `MIN_DATE = '2000-01-01'`, `FUTURE_DAYS = 366`, `TEXT_MAX = { name: 200, unit: 100, long: 1000, icon: 64 }`, `ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/`.

- [ ] **Step 1: Write the failing tests**

`ladder.test.ts`:
- `buildUpLadder(-100, -1, 'count')` and `buildUpLadder(5, 0, 'count')` return within the test (no hang) and equal `[-1]` and `[0]`.
- `cutDownLadder(3, 3, 'count')` and `cutDownLadder(2, 5, 'count')` return `[3]` and `[5]`.

`backupFile.test.ts`, `describe('hostile files')` — start from a valid file (the existing fixture or `mockBackup(today, {})`) and change one field; each `parseBackup(...)` → `{ ok: false, reason: 'invalid' }`:
- build up: `finalGoal` 0, -1, `maxGoalValue(measure, period) + 1`; `startPercent` 0 and 110; `startTarget` 0 and `finalGoal + 1`.
- cut down: `baseline` equal to `limit`; `limit` -1; `baseline` above `maxGoalValue`.
- fixed count: `target` 0; `finalTotal` below `target`.
- decision payload `newFinalGoal` 0 and above the cap.
- `createdOn` '1999-12-31'; a log `date` 367 days after `today`.
- `name` of 201 chars; `why` of 1,001 chars; `icon` of 65 chars.
- habit `id` `'../settings'`; log `habitId` of 65 chars.
Accepted:
- `it('accepts the mockup backup')`: `parseBackup(JSON.stringify(mockBackup(today, {})), today).ok` → true.
- `it('accepts a snapshot round trip')` (extend the existing round-trip test if one exists).
- `it('accepts a log dated a year ahead of the import day')`: 366 days ahead → ok.
- `it('accepts 200-char names and UUID and mock- ids')`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/domain/engine/__tests__/ladder.test.ts src/backup/__tests__/backupFile.test.ts`
Expected: the hostile cases FAIL (accepted today), and the ladder cases time out or fail.

- [ ] **Step 3: Implement**

- `ladder.ts`: when the step is not positive (`finalGoal <= 0` or `startTarget >= finalGoal` for build up; `baseline <= limit` for cut down), return `[finalGoal]` / `[limit]` without looping.
- `backupFile.ts`: extend the `shape` checks (dates with the bounds, texts with the caps, ids with `ID_PATTERN`), and add per-habit revision checks in `isBackupData` (the habit's kind, measure and period decide the rule, as in the spec's Goals 3). A `check`-measure fixed habit keeps its current rule. Reuse `maxGoalValue`, `START_PERCENT_MIN`/`MAX` from `@/domain/constants`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/domain/engine src/backup src/dev`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domain/engine src/backup
git commit -m "fix(backup): refuse hostile files; ladders never loop"
```

### Task 2: The Finish pop grows upward

**Files:**
- Modify: `src/features/detail/Staircase.tsx`
- Test: `src/features/moments/__tests__/Staircase.motion.test.tsx`
- Docs: `../design-system/bad-habits/MASTER.md` §6 Finish row ("scale" → "grows upward, `scaleY` from its base")

**Interfaces:**
- Consumes: `POP_SCALE`, `POP_SPRING`, `staircaseFillMs` (unchanged).

- [ ] **Step 1: Write the failing test**: `it('pops upward from the base')`: the current step's style has `transformOrigin` at the bottom (`'bottom'` or `'50% 100%'`) and its animated transform is `[{ scaleY: … }]` with no `scale`/`scaleX`. The existing spring/delay assertions stay.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx jest src/features/moments/__tests__/Staircase.motion.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**: `popStyle` animates `scaleY`; the bar gets `transformOrigin: 'bottom'`. The dot (a child) moves with the bar's top.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/features/moments src/features/detail`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/detail ../design-system/bad-habits/MASTER.md src/features/moments
git commit -m "fix(motion): the finish pop grows upward"
```

### Task 3: Home keeps visited tab lists, and the phone checklist

**Files:**
- Create: `src/features/home/HomeTabList.tsx`
- Modify: `src/features/home/HomeScreen.tsx`
- Test: `src/features/home/__tests__/HomeScreen.test.tsx`
- Docs: create `../docs/verification/fix-pre-apk.md`, index it in `../docs/verification/README.md`

**Interfaces:**
- Produces: `HomeTabList(p: { tab: Period; ids: string[]; kinds: Record<string, Kind>; met: Record<string, boolean>; host: LogHost; onAdd(): void })`, memoized; it owns its sections (closed groups from the store), its empty state, its `SectionList` and `ScrollFade`. Container testID `home-list-<tab>`.

- [ ] **Step 1: Write the failing tests**

- `it('keeps a visited tab mounted and hides it')`: switch day → week; `home-list-day` is still rendered with `display: 'none'`, `home-list-week` shown; a tab never visited (`month`) is not rendered.
- `it('does not rebuild cards when switching back')`: count `HabitCard` mounts (wrap the real module with a mount counter via `jest.mock(..., () => { const actual = jest.requireActual(...); ... })`); day → week → day mounts the day cards once.
- `it('updates a hidden tab')`: on week, log the day habit through the store; back on day, its card shows done.
- `it('shows one snackbar and one level-up sheet whatever the tab')`.
- Existing HomeScreen tests pass unchanged (header, counts, closed groups, empty states).

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/features/home`
Expected: the new tests FAIL.

- [ ] **Step 3: Implement**: move the per-tab sections, empty state and list from `HomeScreen` into `HomeTabList`. `HomeScreen` keeps `visited: Period[]` (adds the tab on change), renders a `HomeTabList` per visited tab in a `flex: 1` container with `display: 'none'` unless current, and keeps the header, tabs, `AmountSheet`, `LevelUpSheet` and `Snackbar` once. `kinds`/`met` stay computed once in `HomeScreen`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/features/home`
Expected: PASS.

- [ ] **Step 5: Checklist** `fix-pre-apk.md` (format of `feat-motion-polish.md`, How steps): save a backup outside the app first; load the mockup data, open every group, switch Today/Week/Month repeatedly (no lag after the first visit, each tab keeps its scroll); log on Today, switch to Week and back (card done); Finish on a build-up habit whose reached step is the rightmost bar (pop not cut off) and on a cut-down habit; import a real backup of the author's own (it imports); import a hand-edited copy with a habit `finalGoal` of 0 (refused, app unchanged); restore previous data still works. JS only, no new build.

- [ ] **Step 6: Full check and commit**

Run: `npm run typecheck && npm run lint && npm run format:check && npm test`
Expected: all green.

```bash
git add src/features/home ../docs/verification
git commit -m "perf(home): keep visited tab lists"
```
