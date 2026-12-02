# Pre-APK fixes: design

Date: 2026-12-02. Branch: `fix/pre-apk`. Size: a small change (short design).

## Intent

Three fixes before the first real APK, from the author's use of the mockup data and a security pass:

1. Switching Today / Week / Month on Home is a little sluggish when every group is open.
2. On Finish, the reached step's pop is cut off at the right edge of the screen.
3. A crafted backup file can hang the app on every launch (security).

## Goals

1. **Home tabs keep their lists.** A tab's list is built the first time it is shown and kept after that; switching shows the chosen one and hides the others (no rebuild of cards). Each tab keeps its own scroll position. Habits changing (log, edit, delete, closing a group) update every kept list as now. The visible behaviour (headers, counts, closed groups, empty states, the snackbar, level-up sheet, amount sheet) is unchanged.
2. **The pop never widens the bar.** On Finish the reached step pops upward from its base (`scaleY` 1 → 1.06 → 1, transform origin at the bottom, same spring), so it can't cross the screen edge. The dot rides on top of it.
3. **Import refuses data the app could never have made**, with the same reason as any invalid file (`invalid`):
   - Revisions by kind: build up has `finalGoal` ≥ 1 and ≤ `maxGoalValue(measure, period)`, `startPercent` (when present) 10–100, `startTarget` (when present) ≥ 1 and ≤ `maxGoalValue(measure, 'month')` (editing a goal below the current level keeps the old start, so it need not fit under `finalGoal`); cut down has `baseline` > `limit` ≥ 0, both ≤ `maxGoalValue`; fixed has `target` ≥ 1, ≤ `maxGoalValue`, `finalTotal` (when present) ≥ `target` and ≤ `maxGoalValue`; a yes/no (check) fixed habit follows the same fixed rule with the count cap (older versions let it carry a target and a total). Decision payloads' `newFinalGoal` / `newFinalTotal` follow the same caps.
   - Dates (`createdOn`, `effectiveFrom`, log `date`, decision `at`) from 2000-01-01 to one year after the import day.
   - Text: `name` ≤ 200, `unit` / `unitOne` ≤ 100, `why` / `identity` / reminder `whenWhere` ≤ 20,000 characters; `icon` ≤ 64; `exportedAt` ≤ 64. The form itself caps `why`, `identity` and `whenWhere` at 2,000 characters (and a share link is refused when any text is over the import caps), so the app never writes what its import refuses. Generous on purpose (above the form's 2,000 cap on the long texts) so no real backup is refused; the point is to stop megabyte strings.
   - Volume: at most 1,000 habits, and a work budget of Σ days(`createdOn` → import day) × (40 + the habit's revisions + decisions) ≤ 24,000,000 (about what `evaluate()` costs at each launch; a future `createdOn` counts 0; a completed habit counts only to its completion). These limits apply to external files only: the phone's own data (the self-check before a replace and Restore previous data) skips them, so a long-time user is never locked out. An export from a phone over the budget is therefore refused on another phone (only after very heavy use: about 150 habits tracked for 10 years). A heavy real user (50 habits over ten years) stays well inside.
   - Decision payloads are rebuilt from `newFinalGoal` / `newFinalTotal` only; extra keys are dropped.
   - Ids (`habit.id`, revision/log/decision ids, `habitId`): 1–64 characters of `A–Z a–z 0–9 _ -`.
   - **Engine guard (second layer):** `buildUpLadder` and `cutDownLadder` never loop forever: a non-positive step returns the final goal (or limit) as the only level.
   Tests with hostile files for each rule, and the real exported backups (a mockup backup and the format's existing fixtures) still import.

## Non-goals

Making each card cheaper to build (option 2, only if option 1 is still slow on the phone). Share links (they only fill the form, which validates on save). Deep links (they only open screens). Encryption of backups.

## Anti-goals

Refusing a real backup the author made (their daily data). Changing `BACKUP_FORMAT` or the file shape. A tab switch that loses the other tab's state or shows stale cards.

## Approaches

- **Tabs (chosen, option 1):** keep visited tab lists mounted, show one. Dropped: making cards cheaper (fiddly, touches the just-verified quick-log button, switches still rebuild); both (only if 1 isn't enough).
- **Pop:** grow upward only. Dropped: padding the staircase (changes Finish's layout), clipping off (the scroll view would still clip at the edge of the screen).
- **Import:** validate with the form's rules plus an engine guard. Dropped: catching a hang at runtime (a loop can't be caught).

## Calls made by Claude (open to correction)

- Text caps are far above the form's limits, so older or hand-edited real data passes. `why` / `identity` / `whenWhere` allow 20,000 because the form has no cap on them.
- Dates up to one year ahead, so a phone with a wrong clock doesn't refuse its own backup.
- Hidden tab lists still update when habits change (correctness over the last bit of speed).

## Left to the builder

How the lists are hidden (e.g. `display: 'none'` on inactive containers), test seams, and a phone checklist `docs/verification/fix-pre-apk.md` (tabs speed and scroll positions, the Finish pop on a build-up and cut-down habit, importing a real backup and a hostile one) indexed in its README.
