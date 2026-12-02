# feat/motion-polish: quick-log, Undo notice, pills and the Finish pop

How to run the app and set up the phone: see [README.md](README.md).

**No new build and no data reset:** this branch is JavaScript only, so a reload is enough (`npx expo start --dev-client -c`). Still keep a backup outside the app first, as the shared setup says: export one in Settings and save it in Files or Drive.

Run the whole list in both light and dark. Then run it once more with **Remove animations** on (Settings → Accessibility → Color and motion): the motion below becomes a short crossfade or a jump, never a movement, and the haptic stays.

## Quick-log button

- [ ] Yes/No habit: log and undo
  - **How:** on Home, tap the round button of a Yes/No habit. The green fills in from the middle and the white tick draws itself. Tap it again (or Undo) quickly, before it finishes: it reverses from where it is, with no jump.
- [ ] Count habit
  - **How:** tap the "+" of a count habit (and a minutes one). The white "+" stays visible on the green fill when the habit reaches done, and the fill follows the tap.
- [ ] No replay on reopening
  - **How:** log a habit, switch to another tab and back, reopen Home, and open a closed group. Buttons that are already done show the filled state at once: no fill and no tick drawing again.
- [ ] Size and ripple
  - **How:** the button stays the same size before and after a log (44dp, a 48dp touch target). The Android ripple still shows over the fill when you press.

## Undo notice

- [ ] Enter, timeout and close
  - **How:** log a habit. The notice rises in and fades in. Leave it: it fades out by itself. Log again and tap its close: it goes at once.
- [ ] Swipe
  - **How:** swipe the notice sideways: it leaves with the swipe.
- [ ] Undo is immediate
  - **How:** tap **Undo**: the log is undone straight away, without waiting for the notice to leave.
- [ ] A second delete while one is leaving
  - **How:** delete a log (or a habit), and while its notice is still leaving, delete another: the new notice shows and the old one does not come back or cover it.
- [ ] Known open point (expected for now)
  - **How:** tapping **Undo** during the notice's last 150ms fade does nothing. This is a known point for the final review, not a failure.

## Pills

- [ ] Home, Completed, the habit form and Settings
  - **How:** on each screen with a segmented control (Home's period tabs, Completed/Archived, the form's choices, the Settings options), tap another segment: the fill slides behind the labels to it. The Android ripple still shows over the pills.
- [ ] First frame
  - **How:** open Home, Completed, the habit form and Settings. The pill is already in place on the first frame: no flash, no jump, no slide from the left.
- [ ] Large font size
  - **How:** set the font size to 130% and to the largest, and the Display size to the largest. The pill keeps matching the chosen segment, also after a label wraps.

## Finish

- [ ] Build-up habit
  - **How:** on the test data, finish a build-up habit (Developer gallery → Load mockup data, **Push-ups**). The staircase fills step by step, then the reached step pops once (a little bigger, then back). The success buzz comes with the pop, not at the opening.
- [ ] Cut-down habit
  - **How:** the same on a cut-down habit: the pop is on the reached step, with the buzz.
- [ ] A fixed habit
  - **How:** a fixed habit has no staircase: the buzz comes as the screen opens.
- [ ] Leaving early
  - **How:** leave Finish (back) before the pop: no buzz comes afterwards.
- [ ] Level up sheet
  - **How:** the level-up sheet's staircase does not pop.
