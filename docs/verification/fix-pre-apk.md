# fix/pre-apk: faster tab switching, Finish pop, stricter backup import

How to run the app and set up the phone: see [README.md](README.md).

**No new build and no data reset:** this branch is JavaScript only, so a reload is enough (`npx expo start --dev-client -c`). Keep a backup outside the app first, as the shared setup says: export one in Settings and save it in Files or Drive.

Run the whole list in light and dark.

## Home tabs

- [x] Switching Daily / Weekly / Monthly (pass)
  - **How:** load the mockup data (Developer gallery → Load mockup data) and open every group on each tab. Switch Daily, Weekly and Monthly back and forth many times. After a tab's first visit it shows at once, with no lag, and each tab keeps its own scroll position.
- [x] A hidden tab stays correct (pass)
  - **How:** log a habit on Daily, switch to Weekly and back: the card shows done. Close and open a group on Weekly, edit or delete a habit, then switch tabs: every tab shows the change.
- [x] Same look (pass)
  - **How:** the header, the fade under it, the empty tab and the empty first-launch page, the space above the floating tab bar, and a single snackbar and level-up sheet all look as before.

## Finish

- [x] Build-up habit, rightmost bar (pass)
  - **How:** finish a build-up habit whose reached step is the rightmost bar (Load mockup data, **Push-ups**). The pop grows upward and is not cut off. The dot sits on the top of the bar, stays round, fades in with its bar and rides up with the pop.
- [x] Cut-down habit (pass)
  - **How:** the same on a cut-down habit.

## Backup import

- [x] Your own backup imports (pass)
  - **How:** import a real backup of your own (Settings → Back up and restore). It imports.
- [x] A long "why" (pass)
  - **How:** a habit with a long "why" (several paragraphs) still exports and imports.
- [x] An older Yes/No habit (pass)
  - **How:** if you have a Yes/No habit created before Dec 1 with a target above 1, its backup still imports.
- [x] A hostile file is refused (pass)
  - **How:** import a hand-edited copy with a habit `finalGoal` of 0. It is refused and the app is unchanged.
- [x] Restore previous data (pass)
  - **How:** Restore previous data still works.
- [x] A share link with a very long "why" (pass)
  - **How:** open a share link whose why is far longer than a few paragraphs (for example 25,000 characters). The app reports the link as unreadable, or the form refuses to save it with a kind message under the why. Nothing is added and the app is unchanged.
