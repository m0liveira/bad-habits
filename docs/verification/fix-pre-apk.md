# fix/pre-apk: faster tab switching, Finish pop, stricter backup import

How to run the app and set up the phone: see [README.md](README.md).

**No new build and no data reset:** this branch is JavaScript only, so a reload is enough (`npx expo start --dev-client -c`). Keep a backup outside the app first, as the shared setup says: export one in Settings and save it in Files or Drive.

Run the whole list in light and dark.

## Home tabs

- [ ] Switching Daily / Weekly / Monthly
  - **How:** load the mockup data (Developer gallery → Load mockup data) and open every group on each tab. Switch Daily, Weekly and Monthly back and forth many times. After a tab's first visit it shows at once, with no lag, and each tab keeps its own scroll position.
- [ ] A hidden tab stays correct
  - **How:** log a habit on Daily, switch to Weekly and back: the card shows done. Close and open a group on Weekly, edit or delete a habit, then switch tabs: every tab shows the change.
- [ ] Same look
  - **How:** the header, the fade under it, the empty tab and the empty first-launch page, the space above the floating tab bar, and a single snackbar and level-up sheet all look as before.

## Finish

- [ ] Build-up habit, rightmost bar
  - **How:** finish a build-up habit whose reached step is the rightmost bar (Load mockup data, **Push-ups**). The pop grows upward and is not cut off. The dot sits on the top of the bar, stays round, fades in with its bar and rides up with the pop.
- [ ] Cut-down habit
  - **How:** the same on a cut-down habit.

## Backup import

- [ ] Your own backup imports
  - **How:** import a real backup of your own (Settings → Back up and restore). It imports.
- [ ] A long "why"
  - **How:** a habit with a long "why" (several paragraphs) still exports and imports.
- [ ] An older Yes/No habit
  - **How:** if you have a Yes/No habit created before Dec 1 with a target above 1, its backup still imports.
- [ ] A hostile file is refused
  - **How:** import a hand-edited copy with a habit `finalGoal` of 0. It is refused and the app is unchanged.
- [ ] Restore previous data
  - **How:** Restore previous data still works.
- [ ] A share link with a very long "why"
  - **How:** open a share link whose why is far longer than a few paragraphs (for example 25,000 characters). The app reports the link as unreadable, or the form refuses to save it with a kind message under the why. Nothing is added and the app is unchanged.
