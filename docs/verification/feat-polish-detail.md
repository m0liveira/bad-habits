# feat/polish-detail: polish batch 4

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Restart

Use test habits for these, not your real ones. In **Settings → Developer gallery** tap **Seed level-up and finish habits (writes data)**: **Seed: just finished** has 90 days of history (6 → 30 min a day). Open it, then **Mark as completed**. Delete the seeded habits afterwards (the gallery can seed them again).

- [x] The restart form (pass)
  - **How:** Completed → **Restart** on the seeded habit. The title reads **Restart habit**. The goal and the other fields are filled in with what the habit ended with.
- [x] The name is locked (pass)
  - **How:** in the same form, **Name** shows a lock and **You can rename it later in Edit.**, and tapping it opens no keyboard. Kind, Measure and Every show a lock and **To change this, create a new habit.** With TalkBack the name reads **Name: Seed: just finished. You can rename it later in Edit.** Icon, Why, Identity and the reminder can still be changed.
- [x] A long name fits (pass)
  - **How:** at 130% and the largest font size, restart a test habit with a name of about 40 characters. The name wraps next to the lock and nothing is cut off.
- [x] Cancel changes nothing (pass)
  - **How:** change the goal and tap **Cancel**. The habit is still in Completed with its journey line.
- [x] Restart with the same goal (pass)
  - **How:** **Restart** → **Save**. Today opens with the habit back, also when its group was closed. It starts at the first level again (6 min), with no finish screen or banner.
- [x] Back right after saving a restart (pass)
  - **How:** restart a test habit, **Save**, and on Today press the phone's Back (the gesture or the button) at once. It leaves the app or stays on Today. It never shows the old form, or a page that still has the habit as completed.
- [x] A weekly or monthly habit is on its own tab (pass)
  - **How:** complete a weekly (or monthly) test habit and restart it. After **Save**, look for it on the **Weekly** (or **Monthly**) tab of Today: it is there, also when its group was closed. Note whether Today opens on **Daily** instead of the habit's tab.
- [x] Gone from Completed (pass)
  - **How:** open Completed: the habit is no longer there, and there is only one habit with that name in the app.
- [x] History, best streak and calendar are kept (pass)
  - **How:** open the habit: the calendar still shows the 90 days, and the best streak is the one it had before. **Started** shows the restart day.
- [x] Same-day restart (pass)
  - **How:** the restart above was on the day it was completed: today shows as a warm-up day, not as a miss, and a log made today is still there.
- [x] Restart with another goal (pass)
  - **How:** seed again, complete the new **Seed: just finished**, restart it with a final goal of **50**. The first level is 10 min, and the levels lead to 50 min.
- [x] The gap is greyed (pass)
  - **How:** complete a test habit and leave it in Completed for at least two days before restarting it. The days between read as skipped (grey), with no misses, and the streak carries on over them.
- [x] The reminder works (pass)
  - **How:** restart a test habit with **Remind me** on, two minutes from now. The reminder arrives.
- [x] Complete it again (pass)
  - **How:** make a fixed count habit, Until **10**, log 10, complete it, and restart it **the next day** (logs of the restart day itself count). Its total starts at 0. Log 10 more: the finish screen shows again by itself, with the second journey's dates. **Mark as completed** puts it back in Completed.
- [x] Export and restore a backup with it (pass)
  - **How:** with a restarted habit in the app, export a backup, change something, and import that file. The habit comes back active, at the same level, with the same history, reminder and best streak.

## Completed

Use test habits for these. Seed with **Settings → Developer gallery → Seed level-up and finish habits (writes data)**, complete a seeded habit, and archive another one.

- [x] Ripples cover the whole card (pass)
  - **How:** Completed, on the **Completed** and the **Archived** tab, in light and in dark. Press and hold anywhere on a card (name, journey line, why, empty space): a soft green ripple fills the whole card and a tap opens the habit.
- [x] Restart and Restore do not open the habit (pass)
  - **How:** tap **Restart** (opens the restart form) and **Restore** (the habit goes back to Today). The habit's detail screen does not open, and the button's ripple stays on the button.
- [x] Years group the cards (pass)
  - **How:** the cards sit under year headings, newest year first, newest card first inside. Each heading says its count, for example **2026** and **1 habit**.
- [x] Years close, open and are remembered (pass)
  - **How:** tap a year: its cards hide and the chevron turns. Tap again: they come back. Close one, switch to the other tab and back, then reload the app: it stays closed. The Archived tab keeps its own closed years. Closing every year leaves all the headings visible. Today's groups still close and open as before.
- [x] A habit just completed or archived is in an open year (pass)
  - **How:** on the **Completed** and the **Archived** tab, close this year (each needs a habit in it). Complete one test habit: on **Completed** this year is open and shows its card, and on **Archived** it is still closed. Archive another one: now this year on **Archived** is open too. A closed group on Today, and any earlier year, stays closed. Reload the app: it is still so.
- [x] Large font and a small screen (pass)
  - **How:** at 130% font and the largest size (or a narrow screen), the Restart/Restore button never covers the name or the journey line, and the name slides to show its end.
- [x] TalkBack (pass)
  - **How:** swipe through a card: one stop reads the name, journey and why (**button**), then **Restart** or **Restore** as its own stop. A year heading reads, for example, **2026, 1 habit, expanded** and **collapsed** once closed.

## Total

Use test habits for these, not your real ones, and delete them afterwards.

- [x] The total sits before History (pass)
  - **How:** open a habit with logs. A **Total** card (a figure such as **1,500 min**, and **since Nov 5** under it) sits between Next level and History. A habit with no logs shows no Total card.
- [x] Yes/no, count and money read right (pass)
  - **How:** a yes/no habit logged on 3 days reads **3 times** (**1 time** for one). A count habit reads its unit (**1 page**, **1,200 pages**), a money habit reads like **€5,000**.
- [x] It covers every journey (pass)
  - **How:** on a restarted habit the total still includes what was logged before the restart, and **since** names the day the habit was first made.
- [x] A cut-down habit shows what was avoided (pass)
  - **How:** make a daily cut-down count habit with a starting amount of 5 and a unit of **cigarettes**, a few days old. Log 2 on one day and nothing on another. The card reads the sum of the differences (for example **8 fewer cigarettes**) with **compared with when you started**. Today does not count until it ends. A minutes habit reads like **120 min less**, a money one **€900 not spent**.
- [x] The total is on completed habits too (pass)
  - **How:** open a completed habit from Completed: the Total card shows.

## Share and Edit

- [x] Share is a card at the end (pass)
  - **How:** scroll to the bottom of a habit. Under the streak row there is a **Share this habit** card; tapping it opens the QR sheet. The header has no Share, only the back arrow, the name and **Edit**.
- [x] Edit has the size of Save (pass)
  - **How:** **Edit** is as large as **Save** in the form header. At 130% font it still fits next to a long name.
- [x] Archived habits cannot be shared (pass)
  - **How:** open an archived habit from Completed, Archived: there is no Share card. A completed habit still has it.
- [x] TalkBack (pass)
  - **How:** the card is one stop that reads **Share this habit, button**. The Total card reads its figure and the caption.

## Archive

- [x] Archive asks first (pass)
  - **How:** a test habit, **Edit**, **Archive**. A dialog asks **Archive this habit?** with the line about restoring it from Completed, under Archived. **Cancel** keeps the habit on Today. **Archive** (green, not red) archives it and returns to Today.
- [x] A fast double tap archives once (pass)
  - **How:** tap the dialog's **Archive** twice quickly: the habit is archived once and you land on Today. It appears once under Completed, Archived.

## Day sheet

Use a test count or minutes habit with a few days of logs, not a real one. Make a backup outside the app first if you try it on a real habit.

- [x] One entry, one Update (pass)
  - **How:** tap a day with one entry. It shows the entry with its field and a bin, and an **Update** button; there is no **Add entry** field. Change the number and tap **Update**: the sheet closes and the day shows the new number. Leaving the field (tap elsewhere) saves nothing.
- [x] Several entries save together (pass)
  - **How:** tap a day with two or more entries. Change two of them, tap **Update**: both change and the sheet closes. Change one and leave the others: only that one changes.
- [x] An unchanged Update changes nothing (pass)
  - **How:** open a day, change nothing (or type the same number again, for money **12.5** where **12.50** is stored), tap **Update**: the sheet closes and nothing is rewritten.
- [x] An invalid value saves nothing (pass)
  - **How:** with two entries, change one to a good number and the other to **0** or letters. Tap **Update**: a kind message sits under the bad field, the good number is still typed, and nothing changed. Fix it and tap **Update**: both save. A number over the limit (for example **1441** minutes) says it is too large.
- [x] Closing discards the typing (pass)
  - **How:** type a new number, then drag the sheet down. Open the same day again: the old number is back. Open another day: nothing typed before shows there.
- [x] The bin and Undo (pass)
  - **How:** type in the second entry, then tap the bin of the first. The first entry goes at once, **Entry deleted** with **Undo** shows, and what you typed in the second is still there. **Undo** brings the entry back. Deleting the last entry of a day shows the add field.
- [x] A day without entries (pass)
  - **How:** tap an empty past day: the add field and **Add entry** work as before, and there is no **Update** until the day has an entry.
- [x] Keyboard and large font (pass)
  - **How:** at 130% font, tap a field near the bottom of a day with several entries: the keyboard opens and the field stays visible above it, also after you delete an entry above it. **Update** can be reached by scrolling.
- [x] TalkBack (pass)
  - **How:** with several entries, each field reads like **Edit entry 6 min, 1 of 3** and each bin **Delete entry 6 min, 1 of 3**. A bad value reads its message with the field, not only in red.

## Finish

Use test habits. Seed with **Settings → Developer gallery → Seed level-up and finish habits (writes data)** and delete the seeded habits afterwards.

- [x] The choices sit at the bottom (build up) (pass)
  - **How:** open **Seed: just finished** from its banner on Today. Title, journey line, why and staircase are at the top; **Next goal**, **Level up** and **Mark as completed** are at the bottom of the screen, clear of the gesture bar. Also with 3-button navigation, in light and in dark.
- [x] The choices sit at the bottom (fixed) (pass)
  - **How:** make a fixed count habit, Until **10**, and log 10. Its finish screen has no staircase, and the choices are at the bottom in the same way.
- [x] The choices sit at the bottom (cut down) (pass)
  - **How:** a cut-down test habit that has held its limit long enough to finish: **Keep guarding** (with its line above it) and **Mark as completed** are at the bottom, with no goal field. Skip this one if you have no such test habit.
- [x] The keyboard over the goal field (pass)
  - **How:** on the build up or fixed one, tap **Next goal**: the field moves above the keyboard. Type a goal that is too low and tap **Level up**: the message under the field can be read. Close the keyboard: the choices go back to the bottom.
- [x] A large font scrolls (pass)
  - **How:** at the largest font size (or a small screen), with a why of several lines: the page scrolls, nothing overlaps, and the choices come after the staircase. **Mark as completed** can be scrolled fully into view, also while the keyboard is open.
- [x] TalkBack (pass)
  - **How:** swipe through: title, journey, why, staircase, then the choices.

## Notices

Use test habits for these, not your real ones, and delete them afterwards.

- [x] One notice at a time on Detail (pass)
  - **How:** open a cut-down count test habit. Tap **+**: the gentle note shows. Within 5 seconds delete that entry with its bin: the note is replaced by **Entry deleted** with **Undo**; there is one notice, never two on top of each other. **Undo** brings the entry back.
- [x] The newest wins, the other way round (pass)
  - **How:** delete an entry of that habit, then tap **+** within 5 seconds: only the gentle note shows, without **Undo**. It leaves after 5 seconds and the deletion notice does not come back.
- [x] Undo works as before (pass)
  - **How:** on Today and on Detail, tap a yes/no test habit twice: **Entry deleted** with **Undo**. Undo it: the mark is back on its day. Again, and tap the habit a third time instead: the notice goes away. On Detail, delete two entries one after the other: **2 entries deleted**, and **Undo** restores both.
- [x] Where they sit (pass)
  - **How:** on Today the notice floats above the nav bar; on Detail it sits above the gesture area.
- [x] A log that isn't allowed says so (pass)
  - **How:** export a backup outside the app first. Set the phone's date to tomorrow, create a test count habit, and set the date back to automatic. Touch no real habit while the date is changed. On Today, on the test habit: tap **+**, hold **+**, and (with TalkBack's actions) **Add an amount**. Each says **That day cannot be logged.**, nothing is logged and the app does not crash. Delete the test habit.
