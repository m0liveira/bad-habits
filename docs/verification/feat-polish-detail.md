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
