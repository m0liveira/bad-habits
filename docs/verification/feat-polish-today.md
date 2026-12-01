# feat/polish-today: polish batch 3

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Percentages

Use test habits for these, not your real ones.

- [x] A daily habit shows 200% when you do double (pass)
  - **How:** make a daily minutes build-up habit with a final goal of 30 min. On Home tap its **+** and log 60 min in total. The line under the name reads **200% of 30 min**, not 100%.
- [x] A weekly habit shows more than 100% (pass)
  - **How:** make a weekly count habit with a final goal of 3 per week and log 6 this week. The line under the name reads **200% of 3 / wk**.
- [x] A fixed habit past its final total shows more than 100% (pass)
  - **How:** make a fixed money habit with a final total of 200 and log 300. The line reads **150% of** the total.
- [x] The bar stops at full (pass)
  - **How:** on the cards above the bar fills to the end and does not grow past it, and the pace mark and colours are as before.
- [x] A cut-down habit never goes past 100% (pass)
  - **How:** on a cut-down habit that has reached its limit, the line reads **100% toward** the limit, never more.
- [x] Big percentages are readable at 1.3x font (pass)
  - **How:** set the font size to 130% (see README), log 600 min on the 30 min habit: **2000% of 30 min** fits on the card without clipping.

## Hold to count

Use a test count habit (e.g. Push-ups, daily, final goal 50), not a real one, and delete it afterwards.

- [x] Hold and release (pass)
  - **How:** on Home hold the **+** of a count card. After a moment a bubble left of the button counts **+1, +2, +3...** with a tick for each. Release at 5: one entry of 5 appears and the card text updates.
- [x] Sliding off cancels (pass)
  - **How:** hold until the bubble shows a number, then slide your finger well away from the button before releasing. The bubble disappears and nothing is logged.
- [x] Scrolling the list from the button (pass)
  - **How:** start a drag on the **+** right away and scroll the list. The list scrolls, no bubble, nothing logged.
- [x] A call or the Home button mid-hold (pass)
  - **How:** hold the **+** (bubble showing), then press the Home button or take a call. Back in the app nothing was logged and no bubble is left.
- [x] The bubble is readable (pass)
  - **How:** check the bubble for the first card under the tabs (not hidden by them), at 130% and the largest font size, and in dark mode. On a card that is already met (72% faded) the bubble inherits the fade: check it is still easy to read.
- [x] Fast past 10 (pass)
  - **How:** keep holding past 10: the count speeds up. Release at 25: one entry of 25.
- [x] One entry on Detail (pass)
  - **How:** open the habit. The **Today** box button works the same: hold and release logs one entry, listed once under Today. A tap still logs 1.
- [x] Cut-down note (pass)
  - **How:** hold on a cut-down count habit and release. The kind note shows once, not twice.
- [x] Other measures are unchanged (pass)
  - **How:** yes/no (tap marks, tap again undoes), minutes and money (tap opens the amount sheet) behave as before; holding them does nothing special.
- [x] TalkBack (pass)
  - **How:** turn TalkBack on, focus a count card's **+** and open its actions: **Add an amount for Push-ups** opens the amount sheet. Double-tap still logs 1.
- [x] TalkBack double-tap and hold (pass)
  - **How:** with TalkBack on, double-tap and hold a count card's **+**. Note what happens: the **Add an amount** action is the intended way to log many, and a hold may count without announcing anything. Write down whether it counts silently, and that releasing logs a sensible entry or nothing, never a crash.

## Undo

Use test habits (a yes/no and a count one), not real ones, and delete them afterwards.

- [x] Undo then mark again (pass)
  - **How:** on Home mark the habit, tap again to undo it and, while **Entry deleted** shows, tap once more to mark it. The notice leaves at once and the habit stays done. Same with the **Today** box on Detail.
- [x] Undo still works otherwise (pass)
  - **How:** mark, tap again and press **Undo**: the mark is back. On Detail delete two entries of a count habit (one tap per entry) and add a new one: **2 entries deleted** stays and **Undo** brings both back.
- [x] The notice leaves by itself (pass)
  - **How:** undo a mark and wait: the notice leaves after about 5 seconds and the habit stays not done.
- [x] Fast double tap on Mark done logs once (pass)
  - **How:** on Detail tap a past day in the calendar and double tap **Mark done** as fast as you can. There are never two marks: usually the sheet stays open with **Undo done**; a slower second tap undoes the mark, as before, and closes the sheet.

## Groups

Use test habits, not your real ones.

- [x] Close and open each group on each tab (pass)
  - **How:** on Daily, Weekly and Monthly tap each heading (Build up, Cut down, Fixed). The cards hide and the chevron turns right; tap again and they return with the chevron down. Each tab remembers its own. Switching tabs never turns a chevron by itself: close Build up on Daily, switch to Weekly and back, and the chevrons only move when you tap a heading.
- [x] A closed group says what it holds (pass)
  - **How:** a closed Build up or Fixed heading still shows its **x / y done**; a closed Cut down heading shows **2 habits** (or **1 habit**).
- [x] Remembered after a force-stop (pass)
  - **How:** close a group, force-stop the app from Android settings and open it again. The group is still closed.
- [x] A new habit in a closed group (pass)
  - **How:** close Build up on Daily, add a new daily build-up habit. Back on Home the group is open and shows it. Other closed groups stay closed. Restoring an archived or finished habit also opens its group.
- [x] All closed (pass)
  - **How:** close every group on a tab. The headings stay, with no "No daily habits yet" message, and the tab count (like **1/3**) does not change.
- [x] A habit waiting for its finish choice inside a closed group (pass)
  - **How:** with a habit that reached its goal, close its group: the card is hidden. Reopen to see the finish banner. A level-up sheet still appears with the group closed.
- [x] Spacing (pass)
  - **How:** the gap between groups is the same open or closed, with no extra gap above the first heading or below the last.
- [x] TalkBack (pass)
  - **How:** with TalkBack each heading reads as a button, for example **Build up, 1 / 3 done**, and says expanded or collapsed. Double-tap toggles it.
- [x] Remove animations (pass)
  - **How:** turn on Remove animations in Android settings: the chevron jumps instead of turning.
