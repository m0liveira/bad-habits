# Bad Habits: final polish round design

Date: 2026-11-30. Status: decided in conversation and after a builder check; batch 1 detailed here, batches 2–5 recorded as decided and detailed when each starts. Pending the author's approval.

## 1. Intent

The annual recap is merged. Before brainstorming new features, the author wants the whole app polished: about 40 fixes and small reworks collected in `docs/verification/notes.md` from using the app daily, plus the six minors left over from the recap review. The app is both the author's daily tool and a portfolio piece, so each change should feel finished on the phone (Pixel, Android first), not just pass tests.

## 2. Goals, non-goals, anti-goals

Goals
- Every item in `notes.md` done, in five themed batches, each its own spec section, plan, branch (`feat/polish-<name>`) and phone checklist in `docs/verification/`, merged one at a time.
- Batch order (decided): 1 fixes and shared pieces → 2 habit form and yes/no → 3 Today and its cards → 4 Detail, Completed and finish → 5 Settings, recap and dev. Later batches reuse pieces from batch 1 (button shape, snackbar, header fade).

Non-goals
- New features beyond what the notes ask (those come in the brainstorm after this round).
- Engine rule changes, except where a decision below names one.

Anti-goals
- Losing history: no polish item may delete logs the author did not ask to delete (restart and the Year in review list were decided with this in mind).
- Shaming copy or showing a cut-down habit's bad thing as an achievement (MASTER §7), including in the new total card.
- Motion that ignores reduced motion, or text that TalkBack can no longer read in full (sliding titles).

## 3. Constraints

All `CLAUDE.md` rules: tokens through `useTheme()` (no raw hex, no ad-hoc sizes; new tokens go in `tokens.json` and pass `contrast.py`), strings in `src/i18n/en.ts`, writes through `Repository`, `ConfirmDialog` never `Alert`, pure `*Model.ts` view-models with tests, `__DEV__`-only dev helpers. Prefer the installed libraries (Reanimated, react-native-svg, `@gorhom/bottom-sheet`, `react-native-keyboard-controller`); a new native module needs the author's OK because it needs a new EAS build.

## 4. Approaches (decided)

- A. One branch for everything: fewest steps, but one huge review and one huge phone check; one stuck item holds the rest.
- **B. Five themed batches, merged one at a time (picked).** Short checklists the author can finish in one sitting; each batch lands as a real improvement.
- C. Two branches (visual fixes, then behaviour): fewer rounds than B, but the second branch is still large and mixes unrelated screens.

## 5. Batch 1: fixes and shared pieces (branch `feat/polish-fixes`)

Notes: General 1–9, Navbar 1, and the button-rounding items (Habits page 1, Year recap 1).

1. **Old notifications still arrive (General 1).** Cause not yet known; the builder reproduces it first (systematic debugging) and fixes the cause, with a test. What the author sees: reminders keep arriving for a habit that was since changed (reminder time or days), archived or deleted, and the evening check keeps arriving at a time that was since changed. So scheduled notifications are not being replaced when the plan changes. Done means: after any such change (and after the app is next opened), only the current plan fires; a device test covers each of the four cases. Known facts: `syncNotifications` cancels everything and reschedules the plan, but only while the JS side runs (start, store changes); daily reminders are repeating `DAILY` triggers and fire whether or not the habit was already done that day.
2. **Sheet inputs covered by the keyboard (General 2).** Every `Sheet` with a text input (amount sheet, day sheet, any other) keeps the focused input and its button above the keyboard on Android. Builder's call how (`@gorhom/bottom-sheet` keyboard props and its `BottomSheetTextInput`, or `react-native-keyboard-controller`, both installed).
3. **Snackbar (General 3–5).**
   - Position: above the floating nav bar on tab screens (today it is placed `touchMin + lg` above the inset, lower than the bar's top) and above the gesture area elsewhere.
   - Dismiss: swipe it sideways or down to dismiss, plus a small close button for TalkBack and for people who don't swipe. Dismissing never triggers its action (Undo).
   - Look: the app's own card style instead of the dark ink bar: `surface` background, `border` outline, `radius.md`, the same soft lift as the nav bar, `ink` text and a `primary` action. My call; checked in both themes.
4. **Header fade (General 6).** On every scrolling screen built on `ui/Screen` (the three tabs, Detail, the form, Completed, Settings, the dev gallery; not sheets or the recap story, which have their own backgrounds), content scrolling under the fixed top part (title block, period tabs) fades out over a short band instead of being cut sharply (see `docs/screenshots/fading.png`, where cards are cut under the Daily/Weekly/Monthly tabs). Built with an SVG linear gradient from `bg` to transparent, `pointerEvents="none"`; no new module. The same band in dark mode uses the dark `bg`.
5. **Plurals for count units (General 7).** A count habit's unit reads singular for 1 and plural otherwise ("1 page", "0 pages", "2 pages"), everywhere amounts with units are shown (`formatAmountUnit` is the one place). Decided: **B. both forms stored.** The form asks for "Unit (one)" and "Unit (many)"; typing the plural fills the singular by the English rule (drop a trailing "s") until the person edits it. A new nullable column for the singular (migration via `npm run db:generate`); existing habits get the rule-derived singular when read if the column is empty. The backup format carries the new field, and older backups without it still import. Shared links (`sharePayload`) carry it too, and older links without it still open. Over A (the rule alone, wrong for words like "glasses").
6. **Long titles slide (General 8).** Headings, habit names and titles stay on one line with an ellipsis ("My big habi…"). After a pause (~2 s) the text slides to show the end, pauses, and slides back, repeating at a calm pace. Under reduced motion it stays truncated and does not move. The accessibility label is always the full text. One shared `ui/` component, used where names and titles appear (cards, Detail header, Completed list, recap top-habit cards). Short text that fits never moves.
7. **Illustrations in the middle (General 9).** `EmptyState` is centred vertically in the space left on its page (Today empty, Completed/Archived empty, anything else using it).
8. **Nav bar in dark mode (Navbar 1).** The floating bottom nav bar (`FloatingTabBar`). No shadow in dark mode; it stands out instead with a slightly lighter raised surface and its `border` outline. A new token (e.g. `surfaceRaised`) if no existing one reads well; light mode unchanged.
9. **Button rounding (Habits page 1, Year recap 1).** The round New habit button on Today takes the rounded-square shape of the quick-log buttons on the cards (`radius.md`), its neighbours on that screen. The recap's pill text buttons (`RecapStory`) take the shape of `ui/Button` (`radius.sm`). The recap's close and its progress bars stay as they are (the last card's close changes in batch 5).

## 6. Batches 2–5: decisions already made

Detailed in this document when each batch starts; recorded now so nothing is lost.

**Batch 2: habit form and yes/no** (Creating 1–6)
- A yes/no habit (fixed, measure `check`) has no target field (always "done once") and is always endless (no endless/until choice). Existing yes/no habits keep working: their target is already 1.
- New: yes/no habits may be **weekly or monthly** ("did you do X this week?"). Decided: **A. once per period.** The first tap marks the whole period done and the card shows ✓ until the period ends; tapping again on any day of that period undoes it (the log removed is the period's one log). The calendar shows the ✓ on the day it was tapped; undoing removes that one log whatever day it is dated (my call). No engine change: fixed habits already run weekly and monthly (count), and a period with total ≥ target 1 is good; only the form's measure/period rule and the quick-log action change. Over B (several marks per week), which is a count habit under another name.
- Also: the default icon error and always showing it in the picker; the expand button last on the first line of icons; placeholders with examples for Final goal, Current amount, Target and Final total; the Start-at tooltip in a palette green.

### Batch 2 in detail (branch `feat/polish-form`, approved 2026-11-30)

Approaches: **one shared yes/no rule in pure domain code (picked)**, used by the card, Detail and the day sheet; fixing each screen separately (leaves gaps, such as the day sheet logging a second time in a done week); enforcing it in the engine or database (contradicts "no engine change", risks old history). No migration; `BACKUP_FORMAT` and `SHARE_VERSION` unchanged.

Yes/no habits
- **Form:** Day, Week or Month; no target and no until choice; saved as target 1, endless. The preview says "Once a week. No end date."
- **Tap marks the period done, tap again undoes it**, daily too (moved here from batch 3). Undo removes the period's log whatever day it is dated, and shows "Entry deleted · Undo", which restores it with its original date.
- **Card and Detail box:** no pace mark, never "behind". Screen readers hear "Mark X done this week" / "Undo X for this week".
- **Calendar:** weekly and monthly show ✓ on the logged day; daily keeps its look.
- **Day sheet:** on another day of a done period it says "Done on Tuesday" with the undo button, and never adds a second log.
- **Notifications:** already refuse a second log in a done period; unchanged.
- **Old yes/no habits with a higher target or a final total** keep working as they are until next saved in the form, then become target 1, endless. Their logs stay.

The rest of the form
- **Icon:** "?" is a valid choice, always the first tile, no error and no required dot. Closed: one line, with More as its last tile; open: the other icons below and the closing button after the last one (changed by the author after the phone run). Tiles are at least 48dp and fill every line.
- **Placeholders by measure** (minutes / count / money): Final goal 30 / 20 / 50, Current amount 120 / 10 / 60, Target 20 / 3 / 50, Final total 1000 / 100 / 1000, each with "e.g.".
- **Start-at tooltip:** `primary` with `onPrimary` text.
- **Batch 1 leftovers:** "e.g." back on the unit placeholders; a blank singular's error says "like page"; a blank stored singular falls back to the rule, kept in one place.

Tests for the rule and each screen; phone checklist `docs/verification/feat-polish-form.md`.

**Batch 3: Today and its cards** (Habits page 2, Habit card 1–3, General rework)
- Percentages show the real share of the goal, beyond 100% (60 of 30 min = 200%), wherever a "% of goal" is shown; bars stay capped at full (my call).
- Tapping a yes/no quick-log button again undoes it: moved to batch 2.
- Holding the quick-log button on count habits counts up while held and logs the total once on release.
- Collapsible groups (Build up / Cut down / Fixed) on Today.
- Weekly and monthly progress bars show the final goal as the full bar, with a mark for the current goal. Dropped 2026-12-01: see "Batch 3 in detail".

### Batch 3 in detail (branch `feat/polish-today`, approved 2026-12-01)

Approaches: **gesture handler for the hold, card logic in `homeModel` (picked)**, which blocks scrolling during a hold and separates release from cancel; a plain long press with a timer (a scroll during a hold could log); opening the amount sheet on hold (not what was asked). No engine, database, migration, `BACKUP_FORMAT` or `SHARE_VERSION` change.

- **Percentages:** no cap at 100% (60 of 30 min reads 200%); bars stop at full.
- **Weekly and monthly bars stay as they are** (decided by the author 2026-12-01, replacing the note): the full bar is the current goal and the mark is today's pace, so finishing a level's goal fills the bar; the card's "% of goal" and Detail's staircase carry the long view.
- **Hold to count (Today and Detail, count habits):** starts after 0.4 s, adds about 3 a second and speeds up after 10, up to 999, shown in a bubble left of the button. Release logs the total once; sliding off, a call or leaving the app cancels and logs nothing. A tap still logs 1. Cut-down shows its gentle note once. TalkBack gets an "Add an amount" action that opens the amount sheet.
- **Collapsible groups:** tapping a heading closes or opens it; the chevron turns and the done count stays (a closed cut-down group shows its number of habits). Remembered on the phone per tab and group, not in backups. A new habit (or one restored) opens its group.
- **Batch 2 leftovers:** an Undo that can no longer work disappears; the day sheet's "Mark done" never logs twice on a double tap.

Phone checklist `docs/verification/feat-polish-today.md`.

**Batch 4: Detail, Completed and the finish screen**
- Detail: share moves from the header to its own card at the end of the page; the Edit button uses the form's Save button size; a total card before History; the calendar day sheet edits the existing entry in its one input instead of offering a second input.
- Total card for cut-down habits: decided **B. what you avoided**, the sum over closed days of max(0, starting amount − logged), where a day with no log counts as 0 logged (the cut-down rule: a good day needs no entry) and the starting amount is the habit's baseline in effect that day (my calls), labelled "compared with when you started" ("380 fewer cigarettes", "€900 not spent on coffee"). Build-up and fixed show their plain total ("1,500 min read", "€5,000 saved").
- Archive asks first with a non-destructive `ConfirmDialog`.
- Completed: the Today card ripple on completed and archived cards; groups by year, collapsible.
- **Restart: decided B. carries on the same habit.** It goes back to Today with the new goal set in the form, keeps all its history, leaves Completed; the name is locked in the form. Its streak and levels show the gap, like a restore from archive (the `restored` decision already exists; how restart is recorded — a `restored` decision plus a new revision — is settled in batch 4's detail, with engine tests for the gap). Over deleting it (loses history and shrinks past year reviews) and hiding it.
- Finish screen: the "Stay at your limit" label and buttons move to the end of the page.

### Batch 4 in detail (branch `feat/polish-detail`, approved 2026-12-01)

Approaches: **a restart opens a new journey in the same habit (picked)**, recorded as the existing `restored` decision after a `completed` one plus a new revision; resuming exactly like an archive restore (already at the last level, would ask "what's next?" almost at once; an "until" total would already be reached); a new decision type (backups unreadable to older builds). No migration; `BACKUP_FORMAT` and `SHARE_VERSION` unchanged. This is the one engine rule change of the round.

Restart
- **Form:** name, kind, measure and period are locked; goal, start, reminder and the rest are editable. Saving puts the habit back on Today.
- **Levels start over** at the form's start (the author's decision over continuing from the last level); an "until" total counts from the restart day. The completed stretch is a gap like an archived one, and the period of the restart is a warm-up. The current streak carries over the gap.
- **Kept:** every log, best streak, level-ups and past year reviews. Finish, Completed and Detail's "Started" describe the latest journey.

Detail
- **Share** is its own card at the end of the page (not for archived habits); **Edit** is the size of the form's Save.
- **Total card** before History, hidden at zero. Build up and fixed: the total of all logs, "since" the habit's first day ("1,500 min", "42 times" for yes/no). Cut down: what was avoided, the sum over closed, counted periods of max(0, the baseline in effect − the period's total), "compared with when you started" ("380 fewer cigarettes", "120 min less", "€900 not spent"). Warm-up and paused periods don't count.
- **Day sheet:** a day with entries shows each in its own field with its bin and one **Update** button that saves all and closes; closing without it discards. A day without entries keeps one field and **Add entry**. Yes/no unchanged.
- **Archive** asks first (non-destructive `ConfirmDialog`).

Completed and finish
- **Cards:** the whole card is the press target and ripples like Today's; Restart and Restore stay separate buttons.
- **Years:** by the year completed or archived, newest first, collapsible like Today's groups and remembered on the phone.
- **Finish:** the choices sit at the bottom of the screen; on a long page, after everything else.

Leftovers: one snackbar at a time on Detail; a log that isn't allowed shows a kind message instead of failing silently.

Phone checklist `docs/verification/feat-polish-detail.md`.

**Batch 5: Settings, recap and dev**
- Delete all data: a destructive button with `ConfirmDialog`.
- Settings grouped into clearer sections.
- **Year in review: decided B.** One row for the latest year (the closing year from Dec 26, else last year) and an "Earlier years" row that opens the older ones. Every year stays watchable. Over showing only the latest year.
- Recap: the last card's close (×) becomes a replay icon (Watch again button removed); Done and Share full width.
- The recap leftovers: count grouping hard-coded to `toLocaleString('en')`; the growth line lacks "a day"; the share-image footer can overlap at large font; share errors aren't logged; the image can look soft below 3× density; a re-check over a non-tab screen waits for the next day change.
- Dev gallery: the level-up/finish seed and the past-year seed are replaced by one **mockup data** button that fills the app with realistic data covering every screen and state (including a past year, for the recap and comparison). Whether it adds to or replaces the data on the phone (the author's real data lives there) is asked when batch 5 starts.

### Batch 5 in detail (branch `feat/polish-settings`, written 2026-12-01)

Intent: leave Settings tidy, the year review easy to leave or replay, and one button that fills the app with believable data for screenshots and checks, without ever risking the author's data.

Approaches for deleting and mockup data: **reuse the import path (picked)**, where Delete all restores an empty backup and mockup data a generated one, with import's safety copy, single transaction and reload; a second database (safest for the data, but startup, reminders and the notification actions would all depend on which is on); new delete and seed code (repeats import). No schema, migration, engine, `BACKUP_FORMAT` or `SHARE_VERSION` change; no new native module.

Anti-goals: the only safety copy is never overwritten by mockup data; a failed save of the copy changes nothing; no reminder of a deleted habit still rings.

Settings
- **Titled cards:** Preferences (Currency, Week starts on, Theme), Reminders (Evening check), Year in review, Your data (Export, Import, Restore previous, Delete all), About (version; the gallery in development builds). No sub-pages.
- **Year in review:** one row for the latest year with a review (the closing year from Dec 26, else the newest one before), and an "Earlier years" row that opens the others in place, newest first; no such row with one year, no card with none. Not remembered (my call).
- **Delete all data:** the last row of Your data, in `danger`; a dialog with "delete" typed to confirm. It deletes habits, history and settings (back to their defaults) and cancels reminders; a copy is saved first and **Restore previous data** undoes it (author's choice). The dialog says the copy stays on the phone. Off when there are no habits (my call). Phone bookkeeping (device keys) stays, as in an import.

Mockup data (development builds only)
- One gallery button replaces both seeds. It asks first, then **replaces** the phone's data (author's choice) through the safety copy; settings stay as they are (my call). Restore previous data brings the old data back; anything logged meanwhile is lost, and the dialog says so.
- **Guard:** mockup habits carry a recognisable id. While the phone holds only mockup habits, no replacement writes a safety copy. While it holds both mockup and other habits and a copy exists, Delete all, import and a second load refuse with a kind message (restore your data first, or delete the mockup habits); Restore previous data works and doesn't write a copy. With no copy to protect, everything behaves as usual. The guard is in the service, so every build and caller gets it.
- **Coverage**, dated from today so it always works: all kinds, measures and periods; warm-up, on pace, behind, done, over the limit, missed and comeback; just levelled up; just finished (build up, cut down and an "until" total); paused (archived then restored), restarted, completed and archived, in at least two years; a plain total, an avoided total; several entries in a day; reminders; a long name, "?" and other icons, why and identity; two full past years so Earlier years and the comparison show. Deterministic: the same day gives the same data. Believable names, no "Seed:".

Recap
- **Last card:** × becomes a replay icon in the same place ("Watch again" to a screen reader), Watch again's button goes; Done and Share are stacked full width. Other cards are unchanged, × included.
- **Leftovers:** grouping through the shared formatter; the growth line says the period ("a day" / "a week" / "a month"); the share image's footer never overlaps the text at large font; a share error is logged; the image is sharp at any density (the frame is captured at 1080 px); the automatic review checks again when the person returns to a tab screen that day.

Small leftovers (my call): the gallery's 60 s test no longer cancelled by its own Apply step; the recap test that depends on card order; Restart and Restore say the habit's name to screen readers; the "Home groups" comments. Everything else on the deferred lists stays deferred.

Phone checklist `docs/verification/feat-polish-settings.md`, which starts by saving a backup outside the app.

## 7. Left to the builder (batch 1)

Animation timings for the sliding titles and the snackbar; the fade band's height; which keyboard mechanism; the token value for the dark nav bar (must pass `contrast.py` where text sits on it). Tests: snackbar dismiss and position helper, the plural rule, the sliding title's reduced-motion and accessibility label, the notification fix's cause, EmptyState centring where testable. The checklist `docs/verification/feat-polish-fixes.md` with How notes.

## 8. Open for the author

Nothing. Batch 5: mockup data replaces the phone's data; Delete all keeps a copy (decided 2026-12-01).
