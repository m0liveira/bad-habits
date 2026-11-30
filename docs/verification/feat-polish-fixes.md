# feat/polish-fixes: polish batch 1

How to run the app and set up the phone: see [README.md](README.md).

No native changes: the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** some steps below empty the app. Before any of them, export a backup in Settings, save it **outside the app** (Files or Drive) and check that the file is there. Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back. Restore it when you finish.

## Notifications

**Before you start:** a reminder from another copy of the project (Expo Go opened on this project, for example) is not the app's own and the app cannot cancel it. If an old one still arrives, long-press it and write down the app name Android shows, then follow the note at the end of this section.

**Scheduled vs plan block:** Settings → **Developer gallery** → **Scheduled vs plan (read-only)**. It compares what the phone has scheduled with what the app wants (the plan) and changes nothing. All is well when it says **0 not in plan, 0 wrong time, 0 not scheduled**. Read it without leaving the app first unless the item says so, because coming back to the app repairs whatever differs from the plan. Just after the evening check's time, one `evening:` line for today may read **not in plan**: it is the one still on its way. Do not press **Run notification check** between the steps: it applies the plan too and would hide the problem.

In each item below, use a habit with a reminder on every day. Android may deliver a few minutes late when exact alarms are not allowed: press **Run notification check** once now, before you start, and read its **Exact alarms** line.

**Waiting for a notification:** lock the phone and leave it locked until the notification arrives, up to 10 minutes past its time. Do not open the app around the due time unless the item says so. "Nothing arrives" means nothing within those 10 minutes.

- [x] A changed reminder time fires only at the new time (pass)
  - **How:** habit's Detail → **Edit** → Reminder **Yes** → **At** = 2 minutes from now → **Save**. Straight away, **Edit** again → **At** = 4 minutes from now → **Save**. Open the block: the habit has one line, **ok**, with the new time. Lock the phone and leave it locked until the reminder arrives, up to 10 minutes past the second time: nothing before the second time, then exactly one reminder.
- [x] An archived habit's reminder never fires (pass)
  - **How:** set a reminder 2 minutes ahead and save, then archive the habit and press the Home button at once (do not wait). Open the app again and open the block: no line has that habit's id and 0 not in plan. Lock the phone until 10 minutes past the reminder time: nothing arrives. Repeat once with a new reminder 2 minutes ahead, without opening the app again after pressing Home.
- [x] A deleted habit's reminder never fires (pass)
  - **How:** set a reminder 2 minutes ahead and save, then delete the habit. Open the block: no line has that habit's id and 0 not in plan. Lock the phone until 10 minutes past the reminder time: nothing arrives.
- [x] A changed evening-check time fires only at the new time (pass)
  - **How:** leave a daily habit unlogged. Settings → **Evening check** on → **Evening check time** = 2 minutes from now, then change it to 4 minutes from now. Open the block: every `evening:` line is **ok** with the new time, and 0 not in plan. Lock the phone and leave it locked until the evening check arrives, up to 10 minutes past the second time: nothing before the second time, then exactly one evening check. Set your usual time back.
- [x] Opening the app does not lose a reminder that is due (pass)
  - **How:** only says something when **Exact alarms** reads not allowed (Android then delivers late). Set a reminder 2 minutes ahead, save and press Home. At the due time, if it has not arrived yet, open the app, press Home again without changing anything and lock the phone: the reminder still arrives within 10 minutes. Repeat with the evening check (a daily habit left unlogged).

**If an old reminder still arrives:** open the block right away (before **Run notification check**), copy the whole text and note the time it arrived. Also copy any "Could not schedule notifications" or "Notifications left over after sync" warning from the Metro terminal.

## Sheets and the keyboard

Needs a JS reload only (no native change). Android: the sheet lifts itself above the keyboard (`adjustPan`), so the input and its button must both be visible.

- [x] The Amount sheet keeps the input and its button above the keyboard (pass)
  - **How:** on Today, tap the **+** on a minutes or money habit's card (a count or check habit logs straight away and never opens it). The keyboard opens: the field and the **Add** button sit fully above it. Type a value and press **Add**: it logs. Close the keyboard (back): the sheet settles back to its normal height.
- [x] The calendar Day sheet keeps the add field and its button above the keyboard (pass)
  - **How:** habit's Detail → tap a calendar day with 4 or 5 entries (add some first). The sheet is as tall as the screen allows and its content scrolls. Tap the **Add entry** field: the field and the **Add entry** button both end up above the keyboard. Then tap the field of the first and of the last entry: each is above the keyboard. With the add field still focused, type 1 and press **Add entry** twice without closing the keyboard: the new rows appear and the field and button stay visible; type something invalid (for example 0) and press **Add entry**: the error line and the button stay visible. Repeat on a day with no entries: the sheet is short and the field and button are above the keyboard.
- [x] Both sheets still work at 1.3x font (pass)
  - **How:** Android Settings → Display → Font size → largest (or about 1.3x), then repeat the two items above (including the 4 or 5 entry day). Nothing is cut off behind the keyboard.

## Snackbar

Needs a JS reload only. Light and dark: check each item in both (Settings → **Theme**).

- [x] On Today the snackbar sits above the nav bar, not behind it (pass)
  - **How:** Today → log a cut-down habit with the **+** (its gentle note shows as a snackbar). The message floats fully above the nav bar with a small gap, with the card look (surface fill, thin outline, soft shadow in Light, no shadow in Dark).
- [x] On a habit's Detail the snackbar sits above the gesture bar (pass)
  - **How:** Detail → log with the **+** of the **Today** box → tap the **bin** of that entry. Use this bin in every item below too: deleting from a calendar day leaves that day's sheet above the snackbar. The **Entry deleted** snackbar with **Undo** sits just above the gesture bar (no nav bar on this screen).
- [x] Swiping sideways or down dismisses it, and Undo does not run (pass)
  - **How:** delete an entry of the **Today** box with its bin, then drag the snackbar right, then (new delete) left, then (new delete) down, each past a short distance: it slides away and the entry stays deleted. Start one of the drags on the **Undo** label itself: it still swipes away and does not undo. Just after a swipe, a new delete shows a new snackbar that is not dismissed by the old swipe. A short drag, or a drag upward, springs back and it stays. Letting it time out (5 s) still hides it once.
- [x] The × dismisses it, and Undo does not run (pass)
  - **How:** delete an entry of the **Today** box with its bin, tap the **×** at the right of the snackbar: it hides and the entry stays deleted. The × is easy to hit (48 dp).
- [x] A second notice replaces the first with a fresh timer (pass)
  - **How:** with two entries in the **Today** box, delete one with its bin, then within a few seconds the other: the snackbar shows the new message ("2 entries deleted") and stays about 5 s from the second delete.
- [x] TalkBack and large font (pass)
  - **How:** with TalkBack on, delete an entry of the **Today** box with its bin: the message is announced and the **Undo** and **Dismiss** buttons can be focused. At the largest font size a long message wraps and stays readable.
- [x] Recap does not fight the snackbar (pass)
  - **How:** Settings → Year in review → share a card in a way that fails (or skip if it cannot fail). If the snackbar shows, swiping it does not skip or pause the story.

## Header fade

Needs a JS reload only. Light and dark: check each item in both (Settings → **Theme**).

- [x] Content fades out smoothly under the top of the Today list, on every tab (pass)
  - **How:** Today → with enough habits, scroll the **Daily**, **Weekly** and **Monthly** tabs up and down. Cards sliding up under the tabs melt into the page colour over a short stretch, with no visible bands or steps, and the card borders and shadows at the left and right edges fade too. Taps on a card still work right under the fade.
- [x] Nothing is faded at rest (pass)
  - **How:** scroll to the very top on each screen below: the first card or field is fully clear, with a similar gap under the title or tabs to before.
- [x] Completed, Detail, the form, Finish and Settings fade the same way (pass)
  - **How:** scroll Completed (both tabs, with a few habits), a habit's Detail (the title scrolls away and fades), the new-habit form (the Cancel / Save header stays; fields fade under it), the Finish screen (finish a habit), Settings and the **Developer gallery** (Settings, last button). If Settings is too short to scroll, use the largest font size there. Content fades under the top edge of the scrolling area.
- [x] Tapping a field still scrolls it into view (pass)
  - **How:** in the form, leave the name empty and press **Save**, then tap a field near the top and one near the bottom with the keyboard open: each ends up visible, not hidden under the fade or the keyboard.
- [x] Screens with an empty state show no fade (pass)
  - **How:** with no habits, Today and Completed show only their drawing and text, and nothing is washed out at the top.
- [x] The form opened from a share link fades too (pass)
  - **How:** open a shared habit link (or scan its QR from another phone) so the form opens in shared mode. Scroll it: fields fade under the header, nothing is faded at rest, and the fade reaches both screen edges.
- [x] The fade reaches both edges (pass)
  - **How:** on Today and Completed, scroll a card up under the tabs: its left and right edges fade out as much as the middle (no sharp strip at the right edge).

## Plurals

Needs a JS reload only. The database gains one empty column on the first start; export a backup in Settings **before** updating, so there is one made by the old build for the items below.

- [x] Existing data is all there after the update (pass)
  - **How:** open the app on the new build. Every habit, its history, streak and level are as before.
- [x] A new count habit fills the singular (pass)
  - **How:** new habit → Measure **Count**. **Unit (many)** comes first with the placeholder "pages", then **Unit (one)** with "page", both with the required dot. Type "pages" in the first: the second fills as "page". Save, log 1: the entry on Detail reads "1 page". Change that entry to 2: it reads "2 pages".
- [x] A target of one reads singular (pass)
  - **How:** give a count habit a goal of 1: the Today card reads "0 / 1 page" (the unit follows the right-hand number; with 3 it is "1 / 3 pages"). TalkBack on the card's + button says "0 of 1 page today". A limit of 1 reads "0 / 1 max page".
- [x] A count habit made before this build reads singular without editing (pass)
  - **How:** open Detail of an old count habit and log 1: the entry reads "1 page". **Edit** shows **Unit (one)** already filled; **Cancel**.
- [x] A singular fixed by hand is kept (pass)
  - **How:** habit counting "glasses": the second field fills as "glasse". Change it to "glass" and save: 1 reads "1 glass", 2 reads "2 glasses". **Edit** again and change "glasses" to "big glasses": the singular stays "glass".
- [x] Clearing the singular asks for it (pass)
  - **How:** **Edit** a count habit, clear **Unit (one)** and press **Save**: the soft-red message shows and nothing is saved. In a new habit, do the same but switch Measure to **Minutes**: it saves.
- [x] Level up, staircase, finish and recap use the singular (pass)
  - **How:** this needs clean data and the phone's date moved ahead, so do the steps in order.
    1. Settings → export a backup, save it outside the app (Files or Drive) and check the file is there; only then clear the app's storage ([README.md](README.md), "Start from empty data") and open the app.
    2. **Recap:** new habit: **Build up**, **Count**, "glasses" / "glass", every **Month**, Final goal 1. Save and log 1. Settings → **Developer gallery** → **Preview this year's recap**: the top-habit card names the total as "1 glass".
    3. **Staircase:** new habit: **Cut down**, **Count**, "glasses" / "glass", every **Day**, Current amount 3, Limit 1. Save and log nothing. On Detail the last step reads "1 glass", and TalkBack on it says "Level 2: 1 glass".
    4. **Level up:** phone Settings → System → Date and time → automatic time off, date **15 days ahead**. Open the app: the sheet reads "Level 2: 1 glass a day". Close it.
    5. **Finish:** set the date **5 months after** the real one. On the monthly habit's Detail, add an entry of 1 from the calendar in each of the 4 months before the shown one. Back on Today, tap the habit's card (Monthly tab; it says "Goal reached. Choose what's next."): the journey ends "you reached 1 glass a month" and the goal field says "Aim a little higher than 1 glass."
    6. Turn automatic time back on and restore the backup in Settings.
- [x] A backup made before this build restores (pass)
  - **How:** Settings → restore the backup exported before updating: every habit is back and 1 reads "1 page". Then use **Restore previous data**: your data returns, with "glass" kept.
- [x] Share links work across builds (pass)
  - **How:** open a share link or QR made by the old build: the form opens with **Unit (one)** filled. Share the "glasses" habit from the new build and open it: the form shows "glass". If another phone still has the old build, the new link opens there too.

## Long titles

Needs a JS reload only. Check the first two items in light and dark (Settings → **Theme**).

**Before you start:** make a habit named "Morning mindfulness meditation and yoga" (39 characters; the form allows 40) and one named "Read". The long name may just fit the **share sheet** title at the default font size, where it then rightly stays still: check that one at Font size **130%**.

- [x] The long name stays on one line with "…" (pass)
  - **How:** look at it on **Today** (its card), on **Detail** (the header), on the **share sheet** title (Detail → **Share**, at Font size **130%**) and, after finishing or archiving it, on **Completed**. Each shows one line ending in "…", and the icon, the **+** and the text buttons beside it keep their place.
- [x] It slides to the end and back (pass)
  - **How:** watch each of those places (the share sheet again at Font size **130%**). After about 2 seconds the name slides left at a calm pace until its last word ("yoga") is whole, waits a moment, slides back, shows "…" again and repeats. Nothing jumps or flashes when it starts and stops, no letter is cut at the bottom, and it never draws over the icon or the buttons.
- [x] Only the moving name shows while it slides (fixed after the first run) (pass)
  - **How:** reload the JS, then watch the long name on **Today**, **Detail**, **Completed** and the **share sheet** (Font size **130%**), in light and dark. While it slides no still copy shows behind it; at rest it is one clear name ending in "…". With TalkBack on, Detail still reads the whole name once, as a heading.
- [x] Short names and titles never move (pass)
  - **How:** watch the "Read" card, its Detail header, the **Today**, **Completed** and **Settings** titles, the form's title (it stays between Cancel and Save) and the month above the calendar for about 10 seconds: no "…" and no movement.
- [x] A renamed habit starts over (pass)
  - **How:** Detail → **Edit** → rename the long habit to "Walk", save: it fits and stays still. Rename it back: it slides again after the pause.
- [x] Touches go through (pass)
  - **How:** while the name on a Today card is sliding, tap the name itself (the habit opens) and the **+** (it logs). In the share sheet, drag down starting on the title: the sheet closes. On Detail, scroll starting on the name and swipe the calendar starting on the month: both work.
- [x] Remove animations: it never moves (pass)
  - **How:** turn **Remove animations** on, close the app from the recent apps and open it again. The long name shows "…" on Today, Detail, Completed and (at Font size **130%**) the share sheet, and stays still for 10 seconds. Turn it off again afterwards.
- [x] TalkBack reads the whole name, once (pass)
  - **How:** with TalkBack on, swipe through Today, Detail, the share sheet and Completed while the name slides. Detail reads "Morning mindfulness meditation and yoga, heading" as one stop; the share sheet's title is one stop too. The Today card reads its one sentence (name, goal, progress) and the Completed card the name; no extra stop holds only the name.
- [x] Large font and display size (pass)
  - **How:** Font size **130%**, then the largest, then Display size largest: on Today the **+** stays inside the card, on Detail **Share** and **Edit** stay on screen, in the calendar both arrows stay on screen, and the name slides its longer distance to the end.
- [x] The level-up sheet's title (pass)
  - **How:** Today with a level-up waiting (Settings → **Developer gallery** → **Seed level-up and finish habits** makes one): "Level 2: … a day" is on one line; at the largest font size it ends in "…" and slides if it doesn't fit. TalkBack reads it once, as a heading.
- [x] The recap still shows names whole (pass)
  - **How:** Settings → Year in review → play a year with the long habit on a top-habit card: its sentence wraps and shows the whole name. **Share** it: the image shows the whole name too.

## Empty states

Needs a JS reload only. Check in light and dark.

**Before you start:** have a way to see an empty Today (a fresh install or cleared storage, only after saving a backup outside the app: see the top of this page), an empty period tab (for example no monthly habits) and an empty Completed and Archived.

- [x] The drawing and text sit in the middle of the page (pass)
  - **How:** look at fresh-install **Today**, an empty period tab on **Today**, empty **Completed** and empty **Archived**. In each, the drawing, title, text and button sit in the middle of the space between the header (or tabs) and the floating nav bar, not pushed up under the tabs and not hidden behind the nav bar.
- [x] Also at 1.3x font and in landscape (pass)
  - **How:** Font size **130%**, then rotate the phone sideways (if rotation is on). Everything stays reachable: if the content is taller than the space, the page scrolls, and the button can be scrolled clear above the nav bar.

## Nav bar and buttons

Needs a JS reload only. Check the nav bar in light and dark.

- [x] Dark: the nav bar has no shadow and stands out (pass)
  - **How:** Settings → Theme → Dark, look at the floating nav bar on **Today**, **Completed** and **Settings**. It is lighter than the page behind it, has a thin clear outline all round and no blurry shadow under it. The selected tab still reads clearly (green icon and label) and the others are easy to read.
- [x] Light: the nav bar is unchanged (pass)
  - **How:** Theme → Light: the nav bar looks as it did before (same colour, hairline border, soft shadow under it).
- [x] The New habit button is a rounded square (pass)
  - **How:** on **Today**, the **+** at the top right has the same rounded-square corners as the **+** on the habit cards, not a circle.
- [x] The recap buttons have the app's button corners (pass)
  - **How:** Settings → Year in review: **Share**, **Watch again** and **Done** (and **Back**, **Next**) have the same gently rounded corners as the app's other buttons, not pill ends.
