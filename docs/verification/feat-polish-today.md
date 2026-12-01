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
