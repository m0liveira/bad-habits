# Phase 1 device verification checklist

Every item is **pending author**: only the author's Pixel and Expo account can run these. Record pass/fail next to each item, and put screenshots in `docs/screenshots/` as named in each section.

## How to run

From `bad-habits/`:

1. Log in once: `npx eas-cli login`.
2. Development build (needed for notification actions and `/dev/gallery`): `npx eas-cli build --profile development --platform android`, install it on the Pixel, then `npx expo start --dev-client`.
3. Preview APK (the release-like check): `npx eas-cli build --profile preview --platform android`, install the APK.
4. iOS: `npm start` and open the project in Expo Go on an iPhone; confirm Home renders without errors (spec section 3). No iOS EAS build is needed in phase 1.
5. Test in light and dark themes. Airplane mode on for the whole run (the app is offline).

Record here: date 27/11/2026, Pixel model 11 pro, Android version 17, build used Development build version 1.0.0.

## A. Spec section 2 goal walkthrough (on the installed APK, both themes, airplane mode)

- [x] Create the four sample habits: Read (build up), Gym (weekly count), Drinks (cut down), Save (money, fixed) (pass)
- [ ] Quick log each of them from Home (Fail)
- [ ] Backfill yesterday from the day sheet
- [x] Edit Read's goal (pass)
- [x] Archive and restore Gym (pass)
- [ ] Get a level-up through the `__DEV__` seed (`/dev/gallery`, "Seed level-up and finish habits")
- [ ] Finish, then "Level up", and separately "Mark as completed"
- [ ] Reminder plus notification action with the app killed (see Notifications below)
- [ ] Evening check
- [x] Reduced motion (Android "Remove animations") (pass)
- [ ] Font scale 1.3x, nothing clips
- [ ] TalkBack pass on Home and Detail
- [x] Offline throughout: no network error or spinner anywhere (pass)

## B. Per-screen checks

### Milestone 0: Scaffold

- [ ] Placeholder screen renders in Expo Go on the Pixel with no red box — pending author

### Milestone 3: Theme

- [ ] Lora headings and the italic "why" text render with no fallback-font flash on launch — pending author
- [ ] Light and dark themes are both readable (text, borders, primary buttons) — pending author

### Milestone 3: UI primitives (open `badhabits:///dev/gallery`, Expo Go, dev build)

Take screenshots into `docs/screenshots/m3-gallery-light.png` and `m3-gallery-dark.png`. In light and dark:

- [ ] Paper background (not pure white or black) — pending author
- [ ] Cards show a hairline border with no shadow — pending author
- [ ] Progress bar is 8dp tall and pill-shaped, with the pace tick visible — pending author
- [ ] Amber is shown for the "behind" bar — pending author
- [ ] Quick-log button is a 48dp circle with a ripple on press and a light haptic — pending author
- [ ] Segmented read-only state shows the lock and the caption — pending author
- [ ] Sheet has rounded top corners and sits above the gesture bar — pending author
- [ ] With Android "Remove animations" on, the button and bar jump to their final state — pending author
- [ ] With the largest font size, nothing clips — pending author

### Task 14: App shell (Expo Go, dev build)

- [ ] Cold start shows the splash, then the tabs, with no flash of a fallback font — pending author
- [ ] Tab bar (Habits, Completed, Settings) sits above the gesture bar — pending author
- [ ] Switching system dark mode recolors the tab bar and screens immediately — pending author
- [ ] Migrations apply on first launch (fresh install opens without an error screen) — pending author

### Task 15: Home screen (Pixel, light and dark; screenshots to `docs/screenshots/home-light.png` and `home-dark.png`)

Seed four habits (Read, Gym, Drinks, Save) via the app.

- [ ] Compare with the spec 8.1 sketch: sections with end labels (1/1 done, ends Sun, ends Nov 30) — pending author
- [ ] Bar is green on pace and amber behind, with the pace tick visible on weekly and monthly cards — pending author
- [ ] Level tag sits on the right in `inkMuted`; the why is not shown on cards — pending author
- [ ] Quick log animates, the haptic fires, and the numbers update with no width jitter — pending author
- [ ] TalkBack reads "Log 1 for Gym. 1 of 3 this week." and can focus the log button separately from the card — pending author
- [ ] Targets are at least 48dp, checked by thumb — pending author
- [ ] Font scale 1.3x does not clip card text — pending author
- [ ] Amount sheet: the money field is not hidden by the keyboard and accepts "12,50" — pending author
- [ ] Cut-down +1 shows the kind note followed by the why, above the tab bar — pending author

### Task 16: Create / Edit form (Pixel, light and dark; screenshots to `docs/screenshots/form-*.png`)

Create one habit of each kind (build up, cut down, fixed).

- [ ] Labels are visible above every input (no placeholder-only) — pending author
- [ ] Kind-specific fields swap without layout jumps — pending author
- [ ] The preview updates live as you type and as the slider moves — pending author
- [ ] Read-only fields in edit mode show the lock plus the caption, not grey controls — pending author
- [ ] The keyboard does not cover the focused input (Final goal, When and where) — pending author
- [ ] The Save bar sits above the gesture area — pending author
- [ ] Delete is the only red element; the confirm dialog offers Cancel and Delete — pending author
- [ ] Reminder days are 48dp thumb targets and the intention sentence reads correctly — pending author

### Task 17: Habit detail (Pixel, light and dark; screenshots to `docs/screenshots/detail-*.png`)

Check Read (build up), Gym (weekly) and Drinks (cut down).

- [ ] The staircase reads correctly for each habit; Drinks descends left to right — pending author
- [ ] The "You are here" outline is visible in dark mode — pending author
- [ ] Miss cells are hollow clay rings with no cross and no red — pending author
- [ ] Level-up chevrons are visible on the level-up day — pending author
- [ ] Today is outlined — pending author
- [ ] Calendar cells are at least 44dp; the month arrows are usable with TalkBack — pending author
- [ ] Swiping the calendar left and right changes the month without fighting the page scroll — pending author
- [ ] Gym shows dotted days and a result mark at the end of each week row — pending author
- [ ] The next-level meter reads "4 of 14 good days toward the next level" in TalkBack — pending author

### Task 18: Day sheet (Pixel, light and dark; screenshots to `docs/screenshots/day-sheet-*.png`)

- [ ] Backfilling yesterday on a habit with a miss turns the miss ring into a hit and the level meter updates immediately — pending author
- [ ] The Undo snackbar sits above the tab bar and gesture area, and stays after the sheet closes — pending author
- [ ] The sheet can be dragged to close; the keyboard pushes the sheet so the focused field stays visible — pending author
- [ ] Entry delete buttons are 48dp thumb targets; TalkBack reads "Delete entry 6 min" — pending author
- [ ] Calendar cells read "today" and "not counted" in TalkBack — pending author

### Task 19: Moments (Pixel, light and dark; screenshots to `docs/screenshots/moments-*.png`)

Use the gallery (`/dev/gallery`, dev build) button "Seed level-up and finish habits" to create a just-leveled and a just-finished habit.

- [ ] The level-up sheet appears once on Home and on the habit's detail, and not again after closing and reopening the app — pending author
- [ ] The finish screen animation is 1s or less and restrained: one subtle fade and the staircase filling step by step, nothing looping — pending author
- [ ] With Remove animations on, only a short crossfade shows — pending author
- [ ] Success haptics fire when the level-up sheet and the finish screen open — pending author
- [ ] "Level up" is prefilled with double the final goal and refuses a goal that is not higher; after it you land on the habit's detail — pending author
- [ ] After "Mark as completed" the habit is gone from Home and appears in Completed — pending author
- [ ] A cut-down habit shows "Keep guarding" instead of "Level up" — pending author

### Task 20: Completed screen (Pixel, light and dark; screenshots to `docs/screenshots/completed-*.png`)

- [ ] The screen reads as a quiet shelf with no badges or trophies — pending author
- [ ] The why is readable in italics on each finished card — pending author
- [ ] Restore puts the habit back on Home at the same level — pending author
- [ ] The read-only detail has no Edit or log buttons — pending author
- [ ] Restart opens a prefilled form; the Restart and Restore buttons are comfortable thumb targets — pending author

### Task 21: Settings screen (Pixel, light and dark; screenshots to `docs/screenshots/settings-*.png`)

- [ ] Switching theme recolors every tab instantly — pending author
- [ ] Captions ("Applies to new habits.", "Only if something is still unlogged.") are readable in both themes — pending author
- [ ] The evening check switch has a TalkBack label ("Evening check") — pending author

### Task 22: Reminders, notification actions and the evening check (Pixel development build: `eas build --profile development --platform android`, then `npx expo start --dev-client`)

- [ ] (a) Set a reminder 2 minutes ahead: it arrives with the intention text ("I will read at 21:00 after dinner, on the couch.") and a "Done" button (a count habit shows "+1") — pending author
- [ ] (b) With the app **swiped away**, tap "Done" on a reminder, then reopen the app: today is logged once and no duplicate appears — pending author
  - Result of (b), write it here: `________` (date, Pixel model, Android version, pass/fail)
  - The task is defined from the app entry (`bad-habits/index.ts`), so a killed app can run it headless. Only if (b) still fails on the device with that entry: in `bad-habits/src/notifications/categories.ts` set `ANDROID_ACTIONS_OPEN_APP = true` (one line; the "Done" button then opens the app and the foreground listener logs it), rebuild the dev client, re-run (b), record the new result above, and note the fallback in the README.
- [ ] (c) Tap the body of a money habit's reminder: the app opens on that habit with the amount entry open (also from a swiped-away app) — pending author
- [ ] (d) Evening check: one notification arrives at the set time only while a daily habit is unmet; logging everything before then means no notification that evening — pending author
- [ ] (e) Deny the notification permission when turning a reminder on: the toggle stays on, a helper text explains how to turn notifications on in the phone's settings, and nothing crashes (same for turning the evening check on in Settings) — pending author

### Final review fixes (Pixel, light and dark)

- [ ] Edit a habit's goal, and choose Level up on a finished habit: both save without an error (no "cannot start a transaction within a transaction") — pending author
- [ ] A weekly or monthly minutes reminder has no "Done" button; tapping it opens the habit with the amount entry open — pending author
- [ ] Reminder day toggles: all seven fit on one row at the Pixel's display size set to largest (about 320dp wide), and each is easy to tap without hitting its neighbour — pending author
- [ ] Quick-log button: with Remove animations on, a press still shows a visible ripple — pending author
- [ ] TalkBack on a form field with an error reads the error together with the field — pending author
- [ ] Edit a habit after a Level up: the preview starts from the current level and the Start at slider is replaced by "Continues from your current level." — pending author

### iOS smoke (Expo Go)

- [ ] Reminders schedule and appear; the action buttons may open the app and log there (accepted per spec §3) — pending author

## C. Open questions for the author to decide after the device run

- (b) Killed-app notification action: record the result above. If it fails, flip the fallback flag `ANDROID_ACTIONS_OPEN_APP = true` in `bad-habits/src/notifications/categories.ts` and note it in the README.
- Should a second "+1" tap on the same delivered notification count? Today it is de-duplicated (dropped). Check on the device whether Android keeps the notification after an action, then decide.
- Money input "1.234" currently parses as 1.23 (a single "." is a decimal separator); euro or pt-BR users may mean 1234. Decide whether to change it.
- Amounts without a leading digit (",50", ".5") are rejected as invalid instead of read as 0.50. Decide whether to accept them.
- For minutes and counts, "1.000" is read as 1 (the "." is a decimal point and the value is whole), not 1000. Decide whether a grouping separator should be allowed there.
- There is no upper bound on a logged amount or a goal (e.g. 99999 minutes in one log is accepted). Decide whether to cap it.
- Hermes: check that a money amount shows as "€14.29" (symbol, two decimals, no stray narrow space) on Home, Detail and the day sheet, since Intl output differs between Hermes and Node.
- The evening check is on by default, but nothing asks for the notification permission until a reminder or the evening switch is turned on, so on Android 13+ it stays silent until then. Decide whether to ask at first launch.
