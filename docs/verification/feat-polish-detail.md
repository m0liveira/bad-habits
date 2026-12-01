# feat/polish-detail: polish batch 4

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Restart

Use test habits for these, not your real ones. In **Settings → Developer gallery** tap **Seed level-up and finish habits (writes data)**: **Seed: just finished** has 90 days of history (6 → 30 min a day). Open it, then **Mark as completed**. Delete the seeded habits afterwards (the gallery can seed them again).

- [ ] The restart form
  - **How:** Completed → **Restart** on the seeded habit. The title reads **Restart habit**. The goal and the other fields are filled in with what the habit ended with.
- [ ] The name is locked
  - **How:** in the same form, **Name** shows a lock and **To change this, create a new habit.**, like Kind, Measure and Every, and tapping it opens no keyboard. With TalkBack it reads **Name: Seed: just finished. To change this, create a new habit.** Icon, Why, Identity and the reminder can still be changed.
- [ ] A long name fits
  - **How:** at 130% and the largest font size, restart a test habit with a name of about 40 characters. The name wraps next to the lock and nothing is cut off.
- [ ] Cancel changes nothing
  - **How:** change the goal and tap **Cancel**. The habit is still in Completed with its journey line.
- [ ] Restart with the same goal
  - **How:** **Restart** → **Save**. Today opens with the habit back, also when its group was closed. It starts at the first level again (6 min), with no finish screen or banner.
- [ ] Gone from Completed
  - **How:** open Completed: the habit is no longer there, and there is only one habit with that name in the app.
- [ ] History, best streak and calendar are kept
  - **How:** open the habit: the calendar still shows the 90 days, and the best streak is the one it had before. **Started** shows the restart day.
- [ ] Same-day restart
  - **How:** the restart above was on the day it was completed: today shows as a warm-up day, not as a miss, and a log made today is still there.
- [ ] Restart with another goal
  - **How:** seed again, complete the new **Seed: just finished**, restart it with a final goal of **50**. The first level is 10 min, and the levels lead to 50 min.
- [ ] The gap is greyed
  - **How:** complete a test habit and leave it in Completed for at least two days before restarting it. The days between read as skipped (grey), with no misses, and the streak carries on over them.
- [ ] The reminder works
  - **How:** restart a test habit with **Remind me** on, two minutes from now. The reminder arrives.
- [ ] Complete it again
  - **How:** make a fixed count habit, Until **10**, log 10, complete it, and restart it **the next day** (logs of the restart day itself count). Its total starts at 0. Log 10 more: the finish screen shows again by itself, with the second journey's dates. **Mark as completed** puts it back in Completed.
- [ ] Export and restore a backup with it
  - **How:** with a restarted habit in the app, export a backup, change something, and import that file. The habit comes back active, at the same level, with the same history, reminder and best streak.

## Completed

Use test habits for these. Seed with **Settings → Developer gallery → Seed level-up and finish habits (writes data)**, complete a seeded habit, and archive another one.

- [ ] Ripples cover the whole card
  - **How:** Completed, on the **Completed** and the **Archived** tab, in light and in dark. Press and hold anywhere on a card (name, journey line, why, empty space): a soft green ripple fills the whole card and a tap opens the habit.
- [ ] Restart and Restore do not open the habit
  - **How:** tap **Restart** (opens the restart form) and **Restore** (the habit goes back to Today). The habit's detail screen does not open, and the button's ripple stays on the button.
- [ ] Years group the cards
  - **How:** the cards sit under year headings, newest year first, newest card first inside. Each heading says its count, for example **2026** and **1 habit**.
- [ ] Years close, open and are remembered
  - **How:** tap a year: its cards hide and the chevron turns. Tap again: they come back. Close one, switch to the other tab and back, then reload the app: it stays closed. The Archived tab keeps its own closed years. Closing every year leaves all the headings visible. Today's groups still close and open as before.
- [ ] Large font and a small screen
  - **How:** at 130% font and the largest size (or a narrow screen), the Restart/Restore button never covers the name or the journey line, and the name slides to show its end.
- [ ] TalkBack
  - **How:** swipe through a card: one stop reads the name, journey and why (**button**), then **Restart** or **Restore** as its own stop. A year heading reads, for example, **2026, 1 habit, expanded** and **collapsed** once closed.
