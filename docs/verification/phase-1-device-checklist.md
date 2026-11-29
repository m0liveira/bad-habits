# Phase 1 device verification checklist

Only the author's Pixel and Expo account can run these checks. Write pass or fail next to each item, and save screenshots to `docs/screenshots/` using the names given in each section. Each item has a **How** note with the steps.

Android menu names below are from a Pixel. If a path differs on your Android version, search for the last word in the Settings search bar.

## How to run

From `bad-habits/`:

1. Log in once: `npx eas-cli login`.
2. Development build (needed for notification actions and the developer gallery): `npx eas-cli build --profile development --platform android`, install it on the Pixel, then `npx expo start --dev-client -c` and open the app. The phone and PC must be on the same Wi-Fi.
3. Preview APK (the release-like check, runs without the PC): `npx eas-cli build --profile preview --platform android`, install the APK.
4. iOS: `npm start` and open the project in Expo Go on an iPhone. Confirm Home renders without errors (spec section 3). No iOS EAS build is needed in phase 1.
5. Test in both light and dark themes. Switch with the app's **Settings → Theme** (Light / Dark), or set Theme to System and use the phone's **Dark theme** quick-settings tile.

**Development build vs. preview APK.** The development build loads its code from your PC over Wi-Fi, so:
- **Offline / airplane mode:** with the dev build, turn on airplane mode and then turn **Wi-Fi back on** (the dev server still needs Wi-Fi). The full offline check belongs to the preview APK, with airplane mode fully on.
- **Killed-app notification action (22b):** a pass on the dev build is good evidence, but repeat it on the preview APK before trusting it.
- The **Developer gallery** (Settings, last button) exists only in the development build. The preview APK doesn't show it.

**Phone setup to do once before the accessibility checks:**
- **TalkBack shortcut (do this first):** Settings → Accessibility → TalkBack → **TalkBack shortcut** → on, set to "Hold volume keys". Then holding both volume keys for 3 seconds turns TalkBack on or off. Without the shortcut, TalkBack is hard to turn off.
- **Remove animations:** Settings → Accessibility → Color and motion → **Remove animations**.
- **Font size:** Settings → Display → **Display size and text** → Font size slider. The notches are 85%, **100%** (default), 115%, **130%**, 150%, 180%, 200%. "1.3x" is two notches above the default. "Largest" is the last notch.
- **Display size** (the same screen, second slider) makes everything bigger. At the largest setting the screen is about 320dp wide (used in "Final review fixes").

**Start from empty data** (for the first-launch check): Settings → Apps → Bad Habits → Storage and cache → **Clear storage**, then open the app.

**Useful TalkBack gestures:** swipe right/left = next/previous item, double tap = activate, two-finger swipe = scroll, swipe down then left = back.

Record here: date 27/11/2026, Pixel model 11 pro, Android version 17, build used Development build and Preview build version 1.0.0.

## A. Spec section 2 goal walkthrough (both themes; airplane mode as described above)

- [x] Create the four sample habits: Read (build up), Gym (weekly count), Drinks (cut down), Save (money, fixed) (pass)
  - **How:** Home → **Add a habit**. Read: Build up, Minutes, Every Day, Final goal 30. Gym: Build up, Count, Every Week, Final goal 3. Drinks: Cut down, Count, Every Day, Current amount 6, Limit 0. Save: Fixed, Money, Every Week, Target 100.
- [x] Quick log each of them from Home (pass)
  - **How:** tap the round button on the right of each card. Expected: Read (minutes) opens **Add an amount**; Gym and Drinks (count) add 1 immediately; Save (money) opens **Add an amount**; a Yes/No habit is marked done. The numbers on the card update. Write down which habit failed and what happened.
- [x] Backfill yesterday from the day sheet (pass)
  - **How:** tap a card to open its detail → under **History**, tap yesterday's cell in the calendar → the day sheet opens → **Add entry** (or **Mark done**). The calendar cell and the level meter update.
- [x] Edit Read's goal (pass)
  - **How:** Read's detail → **Edit** → change **Final goal** → **Save**.
- [x] Archive and restore Gym (pass)
  - **How:** Gym's detail → **Edit** → **Archive**. It leaves Home and shows on the **Completed** tab marked ARCHIVED → **Restore**.
- [x] Get a level-up through the `__DEV__` seed (pass)
  - **How (dev build only):** **Settings** tab → scroll to the bottom → **Developer gallery** → tap **Seed level-up and finish habits (writes data)**. The app reloads with two new habits, "Seed: just levelled up" 🌱 and "Seed: just finished" 🏁. On **Habits**, the level-up sheet ("Level 2: … a day") opens on its own for the 🌱 habit. Close it, then fully close and reopen the app: it must not show again.
- [x] Finish, then "Level up", and separately "Mark as completed" (pass)
  - **How:** on Home, the 🏁 card says "Goal reached. Choose what's next." → tap it → the finish screen ("You did it!"). Choose **Level up**: the Next goal is prefilled with 60 (double 30) → confirm → you land on the habit's detail. Then seed again (each tap of the seed button adds a fresh pair), open the new 🏁 card and choose **Mark as completed**: the habit leaves Home and appears on **Completed**. Delete leftover seed habits afterwards through Edit → Delete.
- [x] Reminder plus notification action with the app killed (pass)
  - **How:** see Task 22 (a) and (b) below. Write down which step failed: no notification at all, no **Done** button, or **Done** didn't log.
- [x] Evening check (pass)
  - **How:** see Task 22 (d) below. Write down whether nothing arrived, or it arrived when it shouldn't have.
- [x] Reduced motion (Android "Remove animations") (pass)
- [x] Font scale 1.3x, nothing clips (pass)
  - **How:** set Font size to 130% (see Phone setup). Go through Home, a detail screen, New habit, Completed and Settings. Fail if any text is cut off, overlaps, or ends in "…" where it shouldn't. Repeat quickly at the largest notch. Put the font back to 100% afterwards.
- [x] TalkBack pass on Home and Detail (pass)
  - **How:** turn TalkBack on (volume-key shortcut). On Home, swipe right through everything. Each card is read as one item, and its log button is a separate item read like "Log 1 for Gym. 1 of 3 this week." Double tap the log button: it logs. Double tap a card: the detail opens. On Detail, swipe through: the level meter is read like "4 of 14 good days toward the next level", calendar days are read with their state ("done", "missed", "today", "not counted"), and **Previous month** / **Next month** work with double tap. Nothing should be skipped, read twice, or read as just "button" with no name.
- [x] Offline throughout: no network error or spinner anywhere (pass)
  - Repeat on the preview APK with airplane mode fully on.

## B. Per-screen checks

### Milestone 0: Scaffold

- [x] Placeholder screen renders in Expo Go on the Pixel with no red box (pass)
  - **How:** superseded. The app now shows Home instead of a placeholder. Mark it pass if the development build opens to Home with no red error screen.

### Milestone 3: Theme

- [x] Lora headings and the italic "why" text render with no fallback-font flash on launch (pass)
  - **How:** fully close the app and reopen it a few times. Titles such as "My habits" use a serif font from the first frame and never jump from a plain font to the serif. A habit's "why" on its detail is in italics.
- [x] Light and dark themes are both readable (text, borders, primary buttons) (pass)
  - **How:** in **Settings → Theme**, switch between Light and Dark and look at Home, a detail screen and the form.

### Milestone 3: UI primitives (Developer gallery, dev build)

**How to open:** **Settings** tab → bottom → **Developer gallery**. The first button, "Scheme: … (tap to switch)", flips the gallery between light and dark. Save screenshots as `docs/screenshots/m3-gallery-light.png` and `m3-gallery-dark.png` (power + volume down). In light and dark:

- [x] Paper background (warm off-white or warm dark, not pure white or black) (pass)
- [x] Cards show a thin hairline border with no shadow (pass)
- [x] Progress bar is thin (8dp) and pill-shaped, with the small pace tick visible (pass)
- [x] Amber is shown for the "behind" bar (pass)
- [x] Quick-log button is a 48dp circle (about a fingertip) with a ripple on press and a light vibration (pass)
- [x] Segmented read-only state ("Period (read-only)") shows the lock and the caption (pass)
- [x] **Open sheet**: the sheet has rounded top corners and sits above the gesture bar (pass)
- [x] With Remove animations on, the button and bar jump straight to their final state (pass)
- [x] With the largest font size, nothing clips (pass)

### Task 14: App shell

- [x] Cold start shows the splash, then the tabs, with no flash of a fallback font (pass)
  - **How:** swipe the app away from Recents, reopen it.
- [x] Tab bar (Habits, Completed, Settings) sits above the gesture bar (pass)
  - **How:** the tab labels aren't under the bottom gesture line, and tapping a tab never triggers the home gesture.
- [x] Switching system dark mode recolors the tab bar and screens immediately (pass)
  - **How:** app **Settings → Theme → System**, then toggle the phone's Dark theme tile with the app open.
- [x] Migrations apply on first launch (fresh install opens without an error screen) (pass)
  - **How:** Clear storage (see How to run) and open the app. Expected: the empty Home ("No habits yet"), not "Something went wrong starting the app".

### Task 15: Home screen (light and dark; screenshots to `docs/screenshots/home-light.png` and `home-dark.png`)

Use the four sample habits from section A.

- [x] Sections with end labels: Today "1/1 done", This week "ends Sun", This month "ends Nov 30" (compare with the spec 8.1 sketch) (pass)
- [x] The bar is green on pace and amber behind, with the pace tick visible on weekly and monthly cards (pass)
- [x] The level tag sits on the right in muted text; the "why" is not shown on cards (pass)
- [x] Quick log animates, the vibration fires, and the numbers update without the text shifting sideways (pass)
- [x] TalkBack reads "Log 1 for Gym. 1 of 3 this week." and the log button can be focused separately from the card (pass)
- [x] Every button is easy to hit with a thumb (at least 48dp) (pass)
- [x] Font size 130% does not clip card text (pass)
- [x] Amount sheet: the money field is not hidden by the keyboard and accepts "12,50" (pass)
  - **How:** quick log Save → type `12,50` → **Add**. Save's card shows €12.50.
- [x] Cut-down +1 shows the kind note followed by the "why", above the tab bar (pass)
  - **How:** quick log Drinks. A message "Logged. A slip is just information, not a failure." appears with Drinks' why, above the tabs.

### Task 16: Create / Edit form (light and dark; screenshots to `docs/screenshots/form-*.png`)

Create one habit of each kind (Build up, Cut down, Fixed) from **Add a habit**.

- [x] Every input has a visible label above it (no placeholder-only fields) (pass)
- [x] Switching Kind swaps the fields without the page jumping (pass)
- [x] The **Preview** updates live as you type and as the **Start at** slider moves (pass)
- [x] In edit mode (detail → **Edit**), read-only fields such as Kind show the lock and "To change this, create a new habit.", not greyed controls (pass)
- [x] The keyboard does not cover the focused input (tap **Final goal**, then **When and where**) (pass)
- [x] The **Save** bar sits above the gesture area (pass)
- [x] **Delete** (edit mode) is the only red element; the dialog offers Cancel and Delete (pass)
- [x] With **Reminder → Yes**, the day buttons are easy thumb targets, and the sentence reads correctly (e.g. "I will read at 21:00 after dinner, on the couch.") (pass)

### Task 17: Habit detail (light and dark; screenshots to `docs/screenshots/detail-*.png`)

Open Read (build up), Gym (weekly) and Drinks (cut down) from Home.

- [x] The staircase of levels reads correctly for each habit; Drinks steps down from left to right (pass)
- [x] The "You are here" outline is visible in dark mode (pass)
- [x] Missed days are hollow clay-colored rings, with no cross and no red (pass)
  - **How:** a habit needs a past day with nothing logged. The seeded habits or a habit created a few days ago work.
- [x] Level-up chevrons show on the level-up day (the 🌱 seed habit's calendar) (pass)
- [x] Today is outlined (pass)
- [x] Calendar cells are comfortably tappable; **Previous month** / **Next month** work with TalkBack (pass)
- [x] Swiping the calendar left/right changes the month without fighting the page scroll (pass)
- [x] Gym shows dotted days and a result mark at the end of each week row (pass)
- [x] TalkBack reads the level meter like "4 of 14 good days toward the next level" (pass)

### Task 18: Day sheet (light and dark; screenshots to `docs/screenshots/day-sheet-*.png`)

**How to open:** a habit's detail → tap a calendar day.

- [x] Backfilling yesterday on a habit with a miss turns the miss ring into a filled day, and the level meter updates immediately (pass)
- [x] Deleting an entry shows an **Undo** bar above the tabs and gesture area, and it stays after the sheet closes (pass)
- [x] The sheet can be dragged down to close; the keyboard pushes the sheet up so the focused field stays visible (pass)
- [x] Entry delete buttons are easy thumb targets; TalkBack reads "Delete entry 6 min" (pass)
- [x] TalkBack reads calendar cells with "today" and "not counted" where they apply (pass)

### Task 19: Moments (light and dark; screenshots to `docs/screenshots/moments-*.png`)

**How:** Settings → **Developer gallery** → **Seed level-up and finish habits (writes data)** (dev build). Each tap adds a fresh 🌱 / 🏁 pair.

- [x] The level-up sheet appears once, on Home and on that habit's detail, and not again after closing and reopening the app (pass)
- [x] The finish screen ("You did it!") animation is 1 second or less: one gentle fade and the staircase filling step by step, nothing looping (pass)
- [x] With Remove animations on, only a short crossfade shows (pass)
- [x] A success vibration fires when the level-up sheet and the finish screen open (pass)
- [x] **Level up** is prefilled with double the final goal (60) and refuses a goal that isn't higher ("Pick a goal above 30."); afterwards you land on the habit's detail (pass)
- [x] After **Mark as completed** the habit is gone from Home and appears on **Completed** (pass)
- [ ] A cut-down habit shows **Keep guarding** instead of **Level up** (not checked)
  - **How:** the seed only makes build-up habits, so this needs a cut-down habit that really finishes (28 good days in a row) and can't be checked quickly by hand yet. Mark it "not checked", or ask for a cut-down seed.

### Task 20: Completed screen (light and dark; screenshots to `docs/screenshots/completed-*.png`)

Use a habit marked completed in Task 19 and the archived Gym from section A.

- [x] The screen reads as a quiet shelf, with no badges or trophies (pass)
- [x] The "why" is readable in italics on each finished card (pass)
- [x] **Restore** puts the habit back on Home at the same level (pass)
- [x] Tapping a finished card opens a read-only detail with no Edit or log buttons (pass)
- [x] **Restart** opens a prefilled New habit form; Restart and Restore are comfortable thumb targets (pass)

### Task 21: Settings screen (light and dark; screenshots to `docs/screenshots/settings-*.png`)

- [x] Switching **Theme** recolors every tab instantly (pass)
- [x] The captions "Applies to new habits." and "Only if something is still unlogged." are readable in both themes (pass)
- [x] TalkBack reads the evening check switch as "Evening check" (pass)

### Task 22: Reminders, notification actions and the evening check (development build)

- [x] (a) Set a reminder 2 minutes ahead: it arrives with the intention text ("I will read at 21:00 after dinner, on the couch.") and a **Done** button (a count habit shows **+1**)
  - **How:** Read's detail → **Edit** → Reminder **Yes** → **At** = the time 2 minutes from now (24h, e.g. `14:32`) → today's day selected → When and where `after dinner, on the couch` → **Save**. Allow notifications when asked. Lock the phone and wait.
- [x] (b) With the app **swiped away**, tap **Done** on a reminder, then reopen the app: today is logged once and no duplicate appears
  - **How:** set a reminder 2 minutes ahead as in (a), then swipe the app away from Recents (keep the dev server running). When the notification arrives, tap **Done** (not the notification body). Open the app: today is logged once.
  - Result of (b), write it here: `________` (date, Pixel model, Android version, build, pass/fail)
  - Only if (b) fails on the device: in `bad-habits/src/notifications/categories.ts` set `ANDROID_ACTIONS_OPEN_APP = true` (one line; the **Done** button then opens the app and logs there), rebuild the dev client, re-run (b), record the new result above, and note the fallback in the README.
- [x] (c) Tap the body of a money habit's reminder: the app opens on that habit with the amount entry open (also from a swiped-away app)
  - **How:** give Save a reminder as in (a); when it arrives tap the text of the notification, not a button.
- [x] (d) Evening check: one notification arrives at the set time only while a daily habit is unmet; logging everything before then means no notification that evening
  - **How:** **Settings → Evening check** on → **Evening check time** = 2 minutes from now. Leave a daily habit (Read) unlogged and wait: one "Evening check" notification ("1 habit left today."). Then log everything, set the time 2 minutes ahead again, and wait: nothing arrives.
- [x] (e) Deny the notification permission when turning a reminder on: the toggle stays on, a helper text explains how to turn notifications on, and nothing crashes (same for the evening check in Settings)
  - **How:** Settings → Apps → Bad Habits → Notifications → off (or Clear storage and answer "Don't allow"). Turn a reminder on in the form: the text "Notifications are off for Bad Habits. You can turn them on in your phone's settings, under Apps." shows. Do the same with Settings → Evening check. Turn notifications back on afterwards.

  ALL Pass

### Final review fixes (light and dark)

- [x] Edit a habit's goal, and choose **Level up** on a finished habit: both save without an error (no "cannot start a transaction within a transaction") (pass)
- [x] A weekly or monthly minutes reminder has no **Done** button; tapping it opens the habit with the amount entry open (pass)
  - **How:** create a Build up, Minutes, Every Week habit with a reminder 2 minutes ahead.
- [x] Reminder day buttons: with **Display size** at the largest (about 320dp wide), all seven fit on one row and each is easy to tap without hitting its neighbour (pass)
- [x] Quick-log button: with Remove animations on, a press still shows a visible ripple (pass)
- [x] TalkBack on a form field with an error reads the error together with the field (pass)
  - **How:** New habit → leave Name empty → **Save** → swipe to the Name field: TalkBack reads "Name" with "Give your habit a name."
- [x] Edit a habit after a Level up: the preview starts from the current level, and the Start at slider is replaced by "Continues from your current level." (pass)
  - **How:** use the 🏁 habit you levelled up in Task 19 → **Edit**.

### Polish round: Home and navbar (development build; light and dark)

Reload the dev build first (`npx expo start --dev-client -c`, then shake → Reload). Have at least: one daily Build up habit, one daily Cut down habit, one weekly habit and one Fixed habit, and no monthly habits.

**Before you start, for older habits:** habits migrated from an emoji whose icon became "?" and older Count habits without a **Counting** unit must be given one on their first edit: **Save** shows a soft-red error ("Pick an icon for your habit." / "Say what you are counting, like pages.") and does not save until you pick an icon and, for Count habits, type what you count. Fix those first so the cards read as intended below.

- [x] Tabs **Daily / Weekly / Monthly** under the header; the app opens on Daily; each tab shows its met count (e.g. "Daily 1/3"), cut-down habits left out of the count (pass)
  - **How:** open the app fresh (swipe it away from Recents, open it again). Tap Weekly, then Monthly, then Daily.
- [x] A tab with no habits still shows: the open-journal drawing, "No monthly habits yet", "Add one when you are ready. Small is fine." and an **Add a habit** button that opens the form (pass)
  - **How:** tap **Monthly** (with no monthly habit), then the button.
- [x] Inside a tab, headings **Build up / Cut down / Fixed** in that order, only for kinds that have habits; Build up and Fixed show "1 / 2 DONE" on the right, Cut down shows no count (pass)
  - **How:** look at Daily and Weekly.
- [x] Met habits sink to the bottom of their heading and are slightly faded; logging below the target again brings it back up (e.g. after deleting the entry) (pass)
  - **How:** with two unmet daily Build up habits, log the top one to its target with its button. It moves below the other one and fades.
- [x] Header fade: "My habits", the date, + and the tabs stay put; cards scroll under them and fade out just below the tabs, with no hard edge and no grey band (pass)
  - **How:** with enough habits to scroll (add a few if needed), scroll the Daily list slowly up and down. Check in Light and in Dark.
- [x] Card labels match the spec examples: under the name the final-goal percentage ("33% of 30 min", "33% of 3 / wk", "20% toward 0", "32% of €2,000", "streak 2 wk", "streak 6 days"); under the bar left "done / goal" with the unit ("10 / 6 min", "€40 / €100", "12 / 20 pages", "2 / 4 max drinks", "Completed" / "Working on it") and right what is left ("done today", "8 left today", "1 more this week", "2 left today", "1 over") (oass)
  - **How:** compare each card against spec §5.4. Weekly and monthly cards show the pace tick on the bar; the words never say "behind".
- [x] The log button is a rounded square (not a circle), "+" for every measure and a check mark only for Yes/No; it fills dark green once the period is done; it is easy to hit with the thumb (pass)
  - **How:** look at a Minutes, a Count, a Money and a Yes/No card; log the Yes/No one.
- [x] Whole-card ripple: pressing anywhere on a card (icon, name, bar, the text under it) shows one soft-green ripple clipped to the card's rounded corners and opens the habit; pressing the button shows only the button's own ripple and logs, without opening the habit (pass)
  - **How:** press-and-hold different spots of a card, then the button.
- [x] The navbar floats about the cards' width, with rounded corners like the cards, above the gesture area; the last card can be scrolled fully above it (pass)
  - **How:** scroll to the bottom of the longest tab.
- [x] Both themes: Light and Dark look right (tabs, headings, faded cards, the drawing, the fade strip matches the page colour) (pass)
  - **How:** Settings → Theme → Light, then Dark, and repeat the look at Home.
- [x] Font scale 1.3x: tab labels with their counts, headings and card texts don't clip or overlap; long names wrap to two lines (pass)
  - **How:** Font size at 130% (see Phone setup), then open Home.
- [x] TalkBack reads the tabs as "Daily, 1/3" (selected / not selected), and each card and its button separately: the card as "Read, 33% of 30 min, 10 / 6 min, done today", then the button as "Log an amount for Read. …" (pass)
  - **How:** turn TalkBack on, swipe right through the header, tabs and the first card.
- [ ] iOS (Expo Go): VoiceOver reaches the card and its log button as two separate items (card label as above, then "Log an amount for Read. …"), and double-tapping the button logs without opening the habit (not tested)
  - **How:** on the iPhone, Settings → Accessibility → VoiceOver on (or triple-click the side button if the shortcut is set), open Home in Expo Go and swipe right through the first card.

### Polish round: Detail (development build; light and dark)

Reload the dev build first (`npx expo start --dev-client -c`, then shake → Reload). Have at least: one daily Build up habit with a why and an identity and a few good days, one weekly habit, one daily Cut down habit and one Fixed habit.

- [x] Order top to bottom: back, icon, name, Edit; the why and the identity in muted italics; **TODAY** (or **THIS WEEK** / **THIS MONTH**); "STARTED NOV 2" left and "LEVEL 2 / 5" right over the steps; **NEXT LEVEL**; **HISTORY**; the streak row last (pass)
  - **How:** open the daily Build up habit and scroll from top to bottom. A habit without a why or identity shows no empty line under the name.
- [x] Fixing a mistaken entry: today's entries are listed in the Today box (time · amount, a field and a bin); changing a value and leaving the field saves it; the bin removes the entry and shows **Undo**, which brings it back (pass)
  - **How:** log 6 min on the habit with "+", then change the entry's field to 9 and tap outside it: the bar and "9 / … min" update. Tap the bin, then **Undo**. On the weekly habit the entries of the whole week are listed, each with its date. A Yes/No habit marked done lists its entry as "done" with only the bin (no field); the bin and **Undo** work the same.
- [x] Staircase colours: passed levels light green, the current level dark green with a dot on top (ringed in the page colour), future levels the track colour; no "You are here" text; the value under the current step darker and semibold. Cut Down still descends left to right (pass)
  - **How:** look at the Build up habit at level 2 or higher, then the Cut Down habit. Check in Light and in Dark (Settings → Theme).
- [x] Next level: "4 / 14 GOOD DAYS" on the right, a thin bar with one segment per good day needed (filled up to the count), and the sentence "10 more good days and you move up to 18 min. Missing one day won't reset this." (weeks / months on those habits; "… and you finish." on the last level; on the Cut down habit "… and your limit steps down to 6."). No separate miss card any more (pass)
  - **How:** compare with the habit's real numbers. A Fixed habit shows its total or streak view instead, with no Next level.
- [x] After a miss the sentence folds it in: "Miss used, today counts. 10 more good days to 18 min."; after two misses "Fresh start on this level. One good day gets you going."; after a level drop "Stepping back to 6 min for now. Small steps still count." (pass)
  - **How:** use a habit that missed yesterday (or wait a day without logging), then open it.
- [x] Streak row at the end: "Streak 6 days" left, "Best 12 days" right, both muted (pass)
  - **How:** scroll to the bottom; the row clears the floating navbar.
- [x] Font scale 1.3x: the header, the Today box with entries, the step values and the next-level sentence wrap without clipping (pass)
  - **How:** Font size at 130% (see Phone setup), then open the habit.
- [x] TalkBack reads the current step as "Level 2: 12 min, you are here", the other steps as "Level 1: 6 min", and the segment bar as "4 of 14 good days toward the next level" (pass)
  - **How:** turn TalkBack on and swipe right through the Levels and Next level sections.

### Polish round: Form (development build; light and dark)

Reload the dev build first (`npx expo start --dev-client -c`, then shake → Reload). Have at least one existing Build up habit with an identity, so Edit can be checked too.

- [x] Four cards top to bottom: **ABOUT** (Icon, Name, Why), **GOAL** (Kind, Measure, Counting for Count, Every, the amounts, Start at, Preview), **IDENTITY**, **REMINDER**; no scroll bar while scrolling (pass)
  - **How:** tap "+" on Home and scroll the whole form slowly. Check in Light and in Dark (Settings → Theme).
- [x] Header: **Cancel** in muted grey on the left, the title in the middle, **Save** in green on the right, visibly larger than before; there is no save bar at the bottom (pass)
  - **How:** look at the top of the new-habit form.
- [x] Required marks and errors: Icon, Name, Counting and the amount fields carry a small soft-red dot; tapping **Save** on an empty form shows the messages in the same soft red with soft-red field borders, clearly different from the strong red **Delete** button in Edit (pass)
  - **How:** open a new habit and tap **Save** straight away; then open Edit on a habit and compare with **Delete** at the bottom.
- [x] Icon picker: a "?" tile stands selected first; typing "Read" brings the book first, "Drink water" the water drop; tapping a tile turns it green with a white icon and the "?" goes away; **More** (…) opens the full grid of about 40 icons and the chevron closes it (pass)
  - **How:** in the Name field type "Read", then clear it and type "Drink water", watching the row change as you type. Tap **More**, pick a flower, close it.
- [x] Counting: choosing **Count** shows "Counting" with the placeholder "e.g. pages, sessions" between Measure and Every; saving it empty says "Say what you are counting, like pages." (pass)
  - **How:** pick Measure → Count, leave Counting empty and tap **Save**.
- [x] Identity: "I am someone who" sits fixed inside the field in muted text, with "reads every day" as the placeholder; after saving, Detail shows the whole sentence; editing that habit shows only the rest; an older identity that does not start with "I am someone who" is shown whole and saved unchanged unless edited (pass)
  - **How:** type "reads every day", save, open the habit; then Edit it. For the older case, use a habit created before this round with a free-text identity.
- [x] Start at slider: a taller track and a big round thumb; the bubble above it reads e.g. "30% · 9 pages" (or "20% · 6 min") and follows the thumb; at 10% and at 100% the bubble stays fully on screen and its little arrow still points at the thumb; dragging feels right (the thumb is under your finger at both ends) (pass)
  - **How:** Build up, Count, Counting "pages", Final goal 30; drag the slider to both ends and back. With TalkBack on, the slider still reads "Start at, 30% → 9/day" and swipe up/down changes it.
- [x] Reminder reads **No / Yes** (No first); choosing Yes shows At, Days, When and where below as before (pass)
  - **How:** look at the Reminder card and switch it on.
- [x] Keyboard still lifts fields: focusing Name, Counting, the amounts, the identity and the reminder time keeps the field above the keyboard (pass)
  - **How:** tap each field in turn, including the reminder fields at the bottom.
- [x] Delete: in Edit, **Delete** opens the app's own dialog "Delete this habit?" with **Cancel** and a red **Delete**; Cancel, a tap outside and Android Back all close it and keep the habit; **Delete** removes it and goes Home. With TalkBack on, focus lands on the dialog title when it opens (pass)
  - **How:** Edit a throwaway habit, tap **Delete**, try Cancel, outside, Back, then Delete.
- [x] Font scale 1.3x: the icon row wraps, the identity's typed part drops under "I am someone who" instead of squeezing, the dialog's buttons wrap instead of overflowing (pass)
  - **How:** Font size at 130% (see Phone setup), then repeat the form and the delete dialog.

### Polish round: Completed and final pass (development build; light and dark)

Reload the dev build first. Have at least one finished habit and one archived habit (e.g. the archived Gym).

- [x] **Completed** opens on a **Completed** tab, with an **Archived** tab beside it; each tab shows its count (e.g. "Completed 1", "Archived 1") and the old FINISHED / ARCHIVED badges are gone (pass)
  - **How:** open the Completed screen from the navbar.
- [x] Completed tab: each card has the icon and name, the journey line, the why in italics and **Restart**; Archived tab: icon and name with **Restore**, which puts the habit back on Home at the same level (pass)
  - **How:** look at both tabs, then restore the archived habit.
- [x] An empty tab shows the shelf drawing: "Finished habits will rest here." / "Nothing archived. Archive a habit to pause it." (pass)
  - **How:** switch to Archived after restoring the last archived habit.
- [x] Header and tabs stay put while a long list scrolls; the last card scrolls fully above the floating navbar (pass)
  - **How:** archive a few habits and scroll the Archived tab.
- [x] Both themes, font scale 1.3x and TalkBack ("Completed, 1, selected") all look and read right on this screen (pass)
  - **How:** Settings → Theme → Light / Dark; Font size at 130%; TalkBack on.
- [x] Final pass: walk every "Polish round" section above once more in Light and in Dark, and the icon and counting-unit prompts on older habits (pass)
  - **How:** Home, Detail, New / Edit habit, Delete dialog, Completed, Settings.

### iOS smoke (Expo Go)

- [ ] Reminders schedule and appear; the action buttons may open the app and log there (accepted per spec §3) (not checked)

## C. Open questions for the author to decide after the device run

- (b) Killed-app notification action: record the result above. If it fails, flip the fallback flag `ANDROID_ACTIONS_OPEN_APP = true` in `bad-habits/src/notifications/categories.ts` and note it in the README.
- Should a second **+1** tap on the same delivered notification count? Today it is de-duplicated (dropped). Check whether Android keeps the notification after an action, then decide.
- Money input "1.234" currently parses as 1.23 (a single "." is a decimal separator); euro or pt-BR users may mean 1234. Decide whether to change it.
  - Don't change. 
- Amounts without a leading digit (",50", ".5") are rejected as invalid instead of read as 0.50. Decide whether to accept them.
 - Accept and replace with a 0 at the start. **Done** (d3930b4).
- For minutes and counts, "1.000" is read as 1 (the "." is a decimal point and the value is whole), not 1000. Decide whether a grouping separator should be allowed there.
 - No.
- There is no upper bound on a logged amount or a goal (e.g. 99999 minutes in one log is accepted). Decide whether to cap it.
 - Yes, cap it. **Done** (d3930b4): one entry up to 999 counts, 1,440 minutes or 1,000,000 money; goals the same, with minutes scaled to the period.
- Hermes: check that a money amount shows as "€14.29" (symbol, two decimals, no stray narrow space) on Home, Detail and the day sheet.
 - Can't test that.
- The evening check is on by default, but nothing asks for the notification permission until a reminder or the evening switch is turned on, so on Android 13+ it stays silent until then. Decide whether to ask at first launch (your notes say yes).
 - Yes ask on first app launch and disable / enable by the user allowence. **Done** (10be12f).

### Units everywhere (development build; light and dark)

Use a count habit with a "Counting" unit (e.g. Read, counting "pages") and one count habit without a unit.

- [x] Detail: the next-level sentence names the unit ("… move up to 18 pages.") (pass)
- [x] Detail: the staircase shows the unit once, on the last step ("30 pages"); the other steps stay bare numbers (pass)
- [x] TalkBack on a staircase step reads the unit ("Level 1: 6 pages") (pass)
- [x] Detail: today's entries show the unit, and TalkBack reads "Delete entry 3 pages" (pass)
- [x] Level-up sheet title names the unit ("Level 2: 12 pages a day") (seed from Settings → Developer gallery, or wait for a real level-up) (pass)
- [x] Finish screen sentences and the Level up helper name the unit ("… reached 30 pages a day", "Aim a little higher than 30 pages.") (pass)
- [x] Completed: the journey line ends with the unit ("6 → 30 pages · …") (pass)
- [x] Form preview ends with the unit and updates while you type the Counting field ("6 → … → 30 pages/day") (pass)
- [x] Home: TalkBack on the log button reads "… 3 of 8 pages today." (pass)
- [x] A long unit (e.g. "push-ups sets") on the last step at font size 130% wraps to two lines without overflowing (pass)
- [x] When the last step's label wraps, its bar still lines up with the others on one floor (also check a money habit with "€1,000" at 130%) (pass)
- [x] Home card: the goal line under the name names the unit ("33% of 30 pages", "20% toward 0 drinks") (pass)
- [x] The count habit without a unit, and minutes and money habits, look exactly as before (pass)

### Backup and sharing (new development build; light and dark)

This round adds native modules (expo-file-system, expo-sharing, expo-document-picker), so first make and install a new development build: `npx eas-cli build --profile development --platform android`, then `npx expo start --dev-client -c`. The old build will not open the backup screens. Use two habits with some history (one with a reminder) before you start.

- [ ] Export a backup to Google Drive, and again to Files: the file is named `bad-habits-backup-YYYY-MM-DD.json` with today's date
  - **How:** Settings → Backup → **Export backup** → pick Drive (then repeat and pick Files / "Save to device"). Check the file name in Drive or Files.
- [ ] Import on the same phone: the confirmation shows the summary, Replace stays disabled until you type `replace`, then the habits, history and settings come back as in the file and "Backup restored. Your previous data is saved on this phone." shows
  - **How:** after exporting, change something (log today, rename a habit, switch the theme). Settings → **Import backup** → pick the file → type `replace` → **Replace**. The change is gone and everything matches the file.
- [ ] A damaged file and a cancelled picker change nothing
  - **How:** in Files, pick any non-backup file (a photo or a .txt): "This file isn't a Bad Habits backup, or it's damaged. Nothing was changed." shows and the habits are unchanged. Open **Import backup** again and press Back in the picker: no message, nothing changes.
- [ ] **Restore previous data** undoes an import
  - **How:** after the import above, Settings → **Restore previous data** (caption "Saved <date>") → type `replace` → **Replace**: the change you made before importing (today's log, the rename) is back.
- [ ] An import on a phone with no habits promises no saved copy
  - **How:** on a fresh install (or after deleting every habit), import a backup: the confirmation does not say your current data is saved first, and afterwards only "Backup restored." shows.
- [ ] Accents and emoji survive a backup
  - **How:** create a habit named "Ler ✨" with why "Dormir é melhor", export a backup, rename the habit, then import the file: the name and why read "Ler ✨" and "Dormir é melhor" exactly.
- [ ] Export, Import and Restore previous data are greyed out while an import runs
  - **How:** import a large backup and watch the three buttons right after **Replace**: they are dimmed and do nothing until "Backup restored" shows.
- [ ] Reminders match the imported habits
  - **How:** export with a reminder set 3 minutes ahead, then turn that reminder off and import the file: the reminder still arrives at its time. A habit without a reminder in the file sends none.
- [ ] Share by QR: another phone's camera opens Bad Habits on the **New habit** form filled with the habit (name, icon, why, goal from the original start, reminder); nothing is saved until **Save**, and Cancel leaves no habit behind
  - **How:** on the Pixel open a habit → **Share** (next to Edit). The sheet shows the habit name, a QR code on a light square (check it in dark theme too) and "Scan with your phone's camera to add this habit in Bad Habits". Scan it with a second Android phone that has the same development build installed, using the plain camera app, and tap the link it offers.
- [ ] The same QR also works when Bad Habits is closed on the receiving phone: it starts normally and lands on the filled form; after **Save** it goes to Today
  - **How:** swipe Bad Habits away from Recents on the second phone, then scan again.
- [ ] **Send link** shares the link as text; tapping it in a chat opens the filled form
  - **How:** in the share sheet press **Send link** → pick a chat app (e.g. WhatsApp or Messages) and send it to yourself, then tap the `badhabits://share?h=…` link on the receiving phone. If the chat app does not make it tappable, paste it in Chrome's address bar instead.
- [ ] Accents and emoji survive a share
  - **How:** share the habit "Ler ✨" (why "Dormir é melhor") by QR and by **Send link** to the second phone: the New habit form shows "Ler ✨" and "Dormir é melhor" unchanged.
- [ ] A habit with a long why that still fits a QR code scans from another phone
  - **How:** Edit a habit → paste about 1,000 characters in **Why** → Save → **Share**. If only the link shows, shorten the why and try again until the QR code just appears. Scan it with the second phone's camera: the form opens with the whole why.
- [ ] A habit whose why is very long shows only the link, with "This habit has too much text for a QR code. Send the link instead."
  - **How:** Edit a habit → paste a long text (about 2,000 characters) in **Why** → Save → **Share**. No QR code; **Send link** still works.
- [ ] A damaged link shows "This link couldn't be read. Ask for a new one." and **Go to Today** leads to Home
  - **How:** send yourself a share link, delete a few characters from the middle of it, and open it.
- [ ] A link with a stray `%` also shows "This link couldn't be read. Ask for a new one."
  - **How:** send yourself a share link, type a `%` somewhere after `h=` (e.g. `h=ab%cd…`), and open it: the kind message shows and the app does not crash.
- [ ] Completed habits have **Share**; archived habits have none
  - **How:** open a habit from Completed (finished): **Share** is in the header. Archive a habit (Edit → Archive) and open it from Completed: no Share.
