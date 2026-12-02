# Polish batch 5: Settings, recap and dev Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Settings in titled cards with a recoverable Delete all data; a tidier end of the year review and its leftovers; one mockup data button that never risks the author's data.

**Architecture:** Delete all and mockup data go through the existing `applyBackup` (safety copy, one `replaceAll` transaction, `init()`). A guard inside `backupService` decides from the habit ids whether a safety copy is written or the replacement refused. Everything else is view code or pure models beside it.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, Zustand, Drizzle + expo-sqlite, i18next, react-native-view-shot, Jest + RNTL v14 (async: `await` render and `fireEvent`).

**Spec:** `docs/superpowers/specs/2026-11-30-polish-round-design.md`, §2, §3 and "Batch 5 in detail" in §6 only.

App paths are relative to `bad-habits/`; `docs/` and `design-system/` are at the repo root.

## Global Constraints

- All `CLAUDE.md` rules: tokens only through `useTheme()`; strings in `src/i18n/en.ts` (dev gallery texts may stay inline, as today); writes through the store/`Repository`; `src/domain/` stays pure; `ConfirmDialog`, never `Alert`; dates are local `YYYY-MM-DD`, no millisecond math.
- No change to `src/domain/engine/`, `src/data/schema.ts`, `drizzle/`, `BACKUP_FORMAT` or `SHARE_VERSION`; no new native module.
- Anti-goals: the only safety copy is never overwritten by mockup data; a failed save of the copy changes nothing; no reminder of a deleted habit still rings. Kind copy, never shaming.
- `danger` only for Delete all and other destructive actions; colour is never the only sign.
- Graphify-first (`docs/HANDOFF.md` §1), local only; never commit `graphify-out/`.
- Reduced motion (`useMotion()`) and TalkBack for everything new.
- Create and edit files with Write/Edit, not scripts, heredocs or `printf`. Never commit `tsconfig.json` (Expo rewrites it) or `docs/HANDOFF.md`.
- Tests first: run them and record the failures before implementing. Lint prints no warnings.
- Each task that changes what the author sees appends its section to `docs/verification/feat-polish-settings.md` (created in Task 2, indexed in `docs/verification/README.md`), each item with a **How** note in the style of `docs/verification/feat-polish-detail.md`. It starts with: export a backup and keep it outside the app. JS reload only.
- Before each commit, in `bad-habits/`: `npm run typecheck && npm run lint && npm run format:check && npm test` green. Commit messages end with a `Co-Authored-By:` line naming the model that wrote them.

## Review Focus

1. Real data → mockup → Delete all → import → mockup again, in any order: the copy still holds the real data and Restore previous brings it back. (Task 1)
2. Saving the copy fails (full storage), or the replace fails after it: the data on screen and in the database is unchanged and the person is told. (Tasks 1, 3)
3. Delete all with reminders on: the notification plan is empty afterwards; a Done tap on an old notification writes nothing and doesn't crash. (Task 3)
4. Mockup data on Jan 1-14, Feb 29, Dec 26-31 and on any weekday: valid, nothing dated after today, every promised state present. (Task 6)
5. The turn of the year: on Dec 26 Settings' latest row becomes the closing year; on Jan 1 it stays that year; a review that is already marked as shown never opens again when switching tabs. (Tasks 2, 5)

---

### Task 1: Safety copy guard and Delete all

**Files:**
- Create: `src/backup/mockIds.ts`
- Modify: `src/backup/{backupFile,backupService}.ts`, `src/state/store.ts`, `CLAUDE.md` (the `src/backup/` line)
- Test: `src/backup/__tests__/{mockIds,backupService}.test.ts`, `src/state/__tests__/store.backup.test.ts`

**Interfaces:**
- Produces, `mockIds.ts`: `MOCK_ID_PREFIX = 'mock-'`; `type DataKind = 'empty' | 'real' | 'mock' | 'mixed'`; `dataKind(habitIds: Iterable<string>): DataKind`.
- `backupFile.ts`: `emptyBackup(now: Date): BackupFile` (current format, all lists empty, `settings: {}`).
- `backupService.ts`: `class ProtectedCopyError extends Error`; `applyBackup(repo, file, now, opts?: { restoringPrevious?: boolean }): Promise<{ savedPrevious: boolean }>`.
- Store: `applyBackup(file, opts?)` passes `opts` on; `deleteAllData(): Promise<{ savedPrevious: boolean }>` = `applyBackup(emptyBackup(now))`.

Rules, by the kind of the phone's data: `empty` and `mock` write no copy. `real` writes one, as today, restoring included. `mixed`: when a readable copy exists, `restoringPrevious` writes none and any other replacement throws `ProtectedCopyError` before anything is written; when none exists it behaves like `real`. The kind and the copy are read inside `applyBackup`, never passed in.

- [ ] **Step 1: Write the failing tests.**
  - `mockIds.test.ts`: the four kinds; an id that only contains `mock-` further in is real.
  - `backupService.test.ts`: `mockup data never replaces the safety copy` (real → mock → empty → mock → real file imported over mock: the copy is the real data each time, `savedPrevious` true then false); `mixed data with a copy refuses and changes nothing` (copy text and repo snapshot equal before and after); `mixed data without a copy is saved as usual`; `an unreadable copy doesn't count as one`; `restoring previous over mixed data keeps the copy`; `restoring previous over real data still saves it`; `deleting mockup data habits one by one makes the phone usable again` (after the mock habits are gone the kind is real). Review Focus 2: `a failed copy changes nothing`, `a failed replace keeps the data` (extend the existing ones to `emptyBackup`).
  - `store.backup.test.ts`: `deleteAllData empties habits and resets settings to their defaults` (currency, week start, theme, evening check) and keeps device keys (`home.closedGroups`, `recap.autoShown.2025`); `deleteAllData rejects and keeps the state when the copy can't be saved`.
- [ ] **Step 2: Run** `npx jest src/backup src/state/__tests__/store.backup.test.ts` — Expected: the new tests FAIL, the rest pass.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Commit** `feat: delete all data through the safety copy; mockup data never replaces it`.

### Task 2: Settings cards and the year rows

**Files:**
- Move: `src/features/habitForm/FormGroup.tsx` → `src/ui/FormGroup.tsx` (with its test, if any)
- Modify: `src/features/settings/{SettingsScreen,YearInReviewSection,BackupSection,EveningCheckRow}.tsx`, `src/features/completed/CompletedScreen.tsx`, `src/ui/Button.tsx`, `src/state/{homeGroups,store}.ts` (comments), `src/i18n/en.ts`, `MASTER.md`, `CLAUDE.md` (shared pieces)
- Create: `docs/verification/feat-polish-settings.md`; Modify: `docs/verification/README.md`
- Test: `SettingsScreen.test.tsx`, `YearInReviewSection.test.tsx`, `CompletedScreen.test.tsx`

**Interfaces:**
- Produces: `Button` takes an optional `accessibilityLabel` (defaults to `label`). `BackupSection` and `YearInReviewSection` render no title of their own; `SettingsScreen` wraps every section in `FormGroup`, and `YearInReviewSection`'s card is absent when there are no years.

Cards in order: `settings.preferences: 'Preferences'` (Currency, Week starts on, Theme), `settings.reminders: 'Reminders'` (Evening check), `recap.settingsTitle`, `settings.yourData: 'Your data'`, `settings.about`.

- [ ] **Step 1: Write the failing tests.**
  - `SettingsScreen.test.tsx`: `groups settings in titled cards` (the headings in that order, each a header; the currency field inside Preferences, Export inside Your data); `no year card without a review`; the existing tests stay green.
  - `YearInReviewSection.test.tsx`: `shows only the latest year`; `Earlier years opens the others in place, newest first` (label `Earlier years`, expanded state, closed again hides them); `no Earlier years with one year`; `starts closed on every visit`; `the closing year leads from Dec 26 and through Jan` (today 2026-12-25 → 2025 first; 2026-12-26 and 2027-01-01 → 2026).
  - `CompletedScreen.test.tsx`: `Restart and Restore say which habit` (`Restart Read`, `Restore Gym`; visible text unchanged).
- [ ] **Step 2: Run** `npx jest src/features/settings src/features/completed` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Earlier years uses `ui/GroupHeader`, its state local to the section. Copy `recap.earlierYears: 'Earlier years'`, `completed.restartNamed: 'Restart {{name}}'`, `completed.restoreNamed: 'Restore {{name}}'`. The comments in `homeGroups.ts` and on the store's `closedGroups` mention Completed's years.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** sections **Settings** (cards, both themes, 130% and largest font, 320dp, TalkBack) and **Year rows**.
- [ ] **Step 6: Commit** `feat: settings in titled cards; one year row and Earlier years`.

### Task 3: Delete all data in Settings

**Files:**
- Modify: `src/features/settings/BackupSection.tsx`, `src/i18n/en.ts`, `MASTER.md`
- Create: `src/features/settings/DeleteAllRow.tsx`
- Test: `BackupSection.test.tsx`, `src/notifications/__tests__/` (the file that covers the plan and `actions.ts`)

**Interfaces:**
- Consumes: `deleteAllData`, `ProtectedCopyError`, `dataKind`, `restoringPrevious` (Task 1).
- Produces: `DeleteAllRow({ busy, onConfirm })`: the button and its dialog; `BackupSection` owns the busy state, message and the previous copy.

- [ ] **Step 1: Write the failing tests.**
  - `BackupSection.test.tsx`: `deletes everything after typing delete` (confirm off until typed; `deleteAllData` called once on a double press; message `Everything was deleted. A copy is saved on this phone.`; Restore previous data appears); `Cancel deletes nothing`; `Delete all is off with no habits`; `it is last and uses the danger tone`; `says nothing is saved when only mockup data is on the phone` (body and message without the copy line); `a failure says nothing was changed`; `a protected copy explains what to do` for Delete all and for import; `Restore previous passes restoringPrevious`; buttons off while it runs.
  - Notifications: `an empty phone plans nothing` (evening check on before the delete included) and `a Done tap for a deleted habit writes nothing` (name the existing test if it is already pinned).
- [ ] **Step 2: Run** `npx jest src/features/settings src/notifications` — Expected: the new tests FAIL (name any that pass already).
- [ ] **Step 3: Implement.** Copy:
  - `backup.deleteAll: 'Delete all data'`, `deleteTitle: 'Delete all data?'`
  - `deleteBody: 'This deletes all habits and history, and resets settings. A copy is saved on this phone first, so you can bring it back with Restore previous data. It replaces any earlier copy.'`
  - `deleteBodyNoCopy: 'This deletes all habits and history, and resets settings. This is mockup data, so no copy is saved.'`
  - `deleteTypedLabel: 'Type "delete" to confirm'`, `deleteTypedWord: 'delete'`, `deleteAction: 'Delete'`
  - `deleted: 'Everything was deleted. A copy is saved on this phone.'`, `deletedNoCopy: 'Everything was deleted.'`
  - `protected: 'Your data is in Restore previous data, and mockup habits are still here. Restore it, or delete the mockup habits, then try again. Nothing was changed.'`

  Import's dialog uses the no-copy body when the phone holds only mockup data.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Delete all data** (with the backup warning first): delete, restore previous, settings reset, a reminder two minutes ahead never rings, Cancel, TalkBack.
- [ ] **Step 6: Commit** `feat: Delete all data in Settings`.

### Task 4: The review's last card and its words

**Files:**
- Modify: `src/features/recap/{RecapStory.tsx,recapModel.ts}`, `src/lib/format.ts` only if needed, `src/i18n/en.ts`, `MASTER.md`
- Test: `RecapStory.test.tsx`, `recapModel.test.ts`

**Interfaces:**
- Consumes: `groupNumber` in `src/lib/format.ts`.

- [ ] **Step 1: Write the failing tests.**
  - `RecapStory.test.tsx`: `the last card replays from the corner` (label `Watch again`, no `Close`; pressing it goes to the first card, which has Close again); `the Watch again button is gone` (one press target with that label); `Done and Share are stacked full width on the last card` (Done above Share, both stretch, neither in a row); `other cards keep their close and share`; with a screen reader the Back button stays reachable on the last card; `Share still sends the last card`. Fix the test that depends on card order by finding the card by its content.
  - `recapModel.test.ts`: `the growth line says the period` (`level ups on Read, from 6 min to 30 min a day.`, `a week`, `a month`, and the singular); `groups counts through the shared formatter` (1234 pages → `1,234 pages`).
- [ ] **Step 2: Run** `npx jest src/features/recap` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** `RotateCcw` from Lucide in the same touch target as ×. `recap.growth` gets the period as i18next context, like `moments.journey`. Replaying resets the pause and share-failed state.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Year review: last card** (gallery's preview; large font, reduced motion, TalkBack, leaving with Done and Back).
- [ ] **Step 6: Commit** `feat: replay and full-width buttons on the review's last card`.

### Task 5: The share image and the automatic review

**Files:**
- Modify: `src/features/recap/{RecapStory,RecapCardView,ShareCardFrame,useRecapAutoOpen}.ts*`
- Test: `src/features/recap/__tests__/` (the files that cover each; `ShareCardFrame`'s own if missing)

- [ ] **Step 1: Write the failing tests.**
  - `the captured frame is 1080 by 1920 pixels at every density` (PixelRatio 1, 2, 2.625, 3, 3.5: the captured view is `1080 / ratio` by `1920 / ratio` dp and its 360×640 content is scaled by `3 / ratio` from the top left); `the share image ignores the phone's font size` (its text doesn't scale; the story's does); `the footer sits below the content, not over it` (in flow, after it); `the summary card has no footer`.
  - `a failed share is logged and says so kindly` (`console.warn` once with the error; the message shows; the story goes on).
  - Automatic review: `opens when the person returns to a tab that day` (later check over `/habit/x` opens nothing; going to `/` opens it once); `switching tabs never opens it twice`; `launch by a notification or share link opens nothing until the person comes back to a tab`; `a year without a review opens nothing`; `closing the review doesn't reopen it`; the existing tests stay green.
- [ ] **Step 2: Run** `npx jest src/features/recap` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** The recap is built only when a review could open (the key isn't set and the date allows it), so switching tabs stays cheap the rest of the year.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Year review: share and opening** (share at the largest font, sharpness when zoomed; the opening is date-bound, so say it is covered by tests unless the phone's date is Dec 26 to Jan 31).
- [ ] **Step 6: Commit** `feat: sharp share image; the review opens on return to a tab`.

### Task 6: Mockup data

**Files:**
- Create: `src/dev/mockData.ts`, `src/dev/MockDataButton.tsx`
- Delete: `src/dev/{seedMoments,seedRecap}.ts`
- Modify: `app/dev/gallery.tsx`, `src/dev/NotificationDiagnostics.tsx`, `docs/verification/README.md` (what it says about seeds, if anything)
- Test: `src/dev/__tests__/{mockData,MockDataButton}.test.ts*`

**Interfaces:**
- Consumes: `MOCK_ID_PREFIX`, `applyBackup`, `ProtectedCopyError` (Task 1).
- Produces: `mockBackup(today: ISODate, settings: Record<string, unknown>): BackupFile`, pure and deterministic. Every habit id starts with `MOCK_ID_PREFIX`; `settings` (the phone's own `settings.*` keys) are passed through; acknowledgements only for mock habits. At most 6,000 logs.

Coverage the test asserts through `evaluate()`, `recapYears` and the view-models, not through names: every kind × period pair the form allows, every measure; a warm-up, an on-pace, a behind, a done, an over-limit and a missed habit, and a comeback in the recap; an unseen level-up; three waiting choices (build up, cut down, until); an archived-then-restored habit with a skipped gap; a restarted habit; completed and archived habits in two different years each; a build-up total and an avoided total; a day with several entries; a reminder on and one off; `unknown` and at least eight other icons; a name of 40 characters; habits with and without why and identity; two full past years with reviews (`recapYears` has at least two) and a comparison.

- [ ] **Step 1: Write the failing tests.**
  - `mockData.test.ts`, each case over today = 2026-12-01, 2027-01-01, 2027-01-14, 2028-02-29, 2026-12-28 and the seven days from 2026-06-01: `is a valid backup` (`parseBackup(JSON.stringify(...)).ok`); `nothing is dated after today or before its habit` (a log after its habit's completion neither); `covers every state` (the list above; where the calendar makes a state impossible, such as behind on the first day of a month, the test says which days and why); `the same day gives the same data`; `stays under 6,000 logs`; `ids are unique and every habit is a mock`; `loads through replaceAll` (real migrations).
  - `MockDataButton.test.tsx`: `asks before replacing` (Cancel changes nothing); `loads the data and keeps the phone's settings`; `says a copy was saved, or that none was needed`; `a protected copy explains what to do`; `a failure says nothing was changed`; `a double press loads once`.
  - `NotificationDiagnostics`: `the 60 s test survives Apply the app schedule` (scheduled after it, or the step order shown in the list changes).
- [ ] **Step 2: Run** `npx jest src/dev` — Expected: FAIL.
- [ ] **Step 3: Implement.** Button label `Load mockup data (replaces your data)`; dialog title `Replace your data with mockup data?`, body `Your data is saved first. Bring it back with Settings, Restore previous data. Anything you log meanwhile is lost then.`, confirm `Load`, destructive, without typing. Believable names (Read, Gym, Coffee…), no "Seed:". The gallery's doc comment and older seed wording go.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Mockup data** (backup outside the app first): load, look through every screen, Delete all with it on, load again, add a habit and see Delete all refuse, delete that habit, Restore previous data and compare with the real habits.
- [ ] **Step 6: Commit** `feat: one mockup data button replaces the seeds`.
