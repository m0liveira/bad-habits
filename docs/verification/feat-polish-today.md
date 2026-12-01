# feat/polish-today: polish batch 3

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Percentages

Use test habits for these, not your real ones.

- [ ] A daily habit shows 200% when you do double
  - **How:** make a daily minutes build-up habit with a final goal of 30 min. On Home tap its **+** and log 60 min in total. The line under the name reads **200% of 30 min**, not 100%.
- [ ] A weekly habit shows more than 100%
  - **How:** make a weekly count habit with a final goal of 3 per week and log 6 this week. The line under the name reads **200% of 3 / wk**.
- [ ] A fixed habit past its final total shows more than 100%
  - **How:** make a fixed money habit with a final total of 200 and log 300. The line reads **150% of** the total.
- [ ] The bar stops at full
  - **How:** on the cards above the bar fills to the end and does not grow past it, and the pace mark and colours are as before.
- [ ] A cut-down habit never goes past 100%
  - **How:** on a cut-down habit that has reached its limit, the line reads **100% toward** the limit, never more.
- [ ] Big percentages are readable at 1.3x font
  - **How:** set the font size to 130% (see README), log 600 min on the 30 min habit: **2000% of 30 min** fits on the card without clipping.

## Hold to count

Use a test count habit (e.g. Push-ups, daily, final goal 50), not a real one, and delete it afterwards.

- [ ] Hold and release
  - **How:** on Home hold the **+** of a count card. After a moment a bubble left of the button counts **+1, +2, +3...** with a tick for each. Release at 5: one entry of 5 appears and the card text updates.
- [ ] Sliding off cancels
  - **How:** hold until the bubble shows a number, then slide your finger well away from the button before releasing. The bubble disappears and nothing is logged.
- [ ] Scrolling the list from the button
  - **How:** start a drag on the **+** right away and scroll the list. The list scrolls, no bubble, nothing logged.
- [ ] A call or the Home button mid-hold
  - **How:** hold the **+** (bubble showing), then press the Home button or take a call. Back in the app nothing was logged and no bubble is left.
- [ ] The bubble is readable
  - **How:** check the bubble for the first card under the tabs (not hidden by them), at 130% and the largest font size, and in dark mode. On a card that is already met (72% faded) the bubble inherits the fade: check it is still easy to read.
- [ ] Fast past 10
  - **How:** keep holding past 10: the count speeds up. Release at 25: one entry of 25.
- [ ] One entry on Detail
  - **How:** open the habit. The **Today** box button works the same: hold and release logs one entry, listed once under Today. A tap still logs 1.
- [ ] Cut-down note
  - **How:** hold on a cut-down count habit and release. The kind note shows once, not twice.
- [ ] Other measures are unchanged
  - **How:** yes/no (tap marks, tap again undoes), minutes and money (tap opens the amount sheet) behave as before; holding them does nothing special.
- [ ] TalkBack
  - **How:** turn TalkBack on, focus a count card's **+** and open its actions: **Add an amount for Push-ups** opens the amount sheet. Double-tap still logs 1.
