# feat/polish-form: polish batch 2

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Yes/no form

- [x] A weekly and a monthly yes/no habit can be made (pass)
  - **How:** Home → **+** → name it, pick an icon, **Fixed** → **Yes/No** → **Week**. The preview reads **Once a week** and **No end date.** Save. Repeat with **Month** (**Once a month**) and **Day** (**Once a day**). Each habit appears on Home under its own period tab and can be ticked once for the period.
- [x] A yes/no habit asks for no target and no end (pass)
  - **How:** in the same form, with **Yes/No** chosen, there is no **Target**, no **Until when** and no **Final total** field. Switch to **Count** and back: the Target field returns, and a number typed before switching is still there.
- [x] An old yes/no habit opens, saves and keeps its history (pass)
  - **How:** open a yes/no habit you already had → **Edit**: the form opens without a target or end date, and **Save** works without changes. Its calendar and streak are as before. **If it had a target above 1 or an end date, saving converts it to once per period with no end** (its past logs stay). Take a backup first if you want to keep the old setting.

## Tap and undo

Use test habits for these, not your real ones: undoing deletes the mark.

- [x] A daily yes/no habit is undone by a second tap (pass)
  - **How:** on Home tap a daily yes/no habit's check: the card says **Completed**. Tap again: it says **Working on it** and a notice says **Entry deleted** with **Undo**. Press **Undo**: it is done again, with the same time on Detail. Then tap to undo, tap to mark, and press **Undo** on the notice that is still showing: Detail lists one entry, not two.
- [x] A weekly yes/no habit is undone on a later day, and Undo puts the original day back (pass)
  - **How:** mark a weekly yes/no habit, and come back on a later day of the same week: it still says **Completed** (no new mark needed). Tap it: **Entry deleted**. Press **Undo** and open Detail: the entry has its original day and time.
- [x] A monthly yes/no habit does the same (pass)
  - **How:** Home → **Monthly** → tap the habit, tap again, press **Undo**. It stays done until the month ends.
- [x] Yesterday's mark is safe after midnight (pass)
  - **How:** mark a daily yes/no habit in the evening, leave the app open, and after midnight bring it back and tap the habit: today is marked and yesterday keeps its mark in Detail's calendar.
- [x] The Detail box toggles too, with one notice (pass)
  - **How:** open a yes/no habit and tap the check in the **Today** (or **This week**) box twice: one notice, **Entry deleted** with **Undo**. Repeat both taps while it shows: it still says **Entry deleted**, not 2 entries.
- [x] TalkBack names what the tap will do (pass)
  - **How:** with TalkBack on, focus the check of a weekly yes/no habit: **Mark … done this week.** Double tap, focus it again: **Undo … for this week.** Daily says **today**, monthly **this month**.
- [x] Yes/no cards have no pace mark (pass)
  - **How:** late in the week or month, an unmarked weekly or monthly yes/no habit shows an empty bar without the small pace line, on Home and on Detail, and nothing says it is behind.
- [x] A notification's Done works once a week (pass)
  - **How:** give a weekly yes/no habit a reminder in a few minutes. Press **Done** on the notification: the habit is marked once. Set the reminder again for the same week and press **Done** again: still one entry on Detail.

## Calendar

- [x] A weekly or monthly yes/no mark shows a check on its day (pass)
  - **How:** mark a weekly yes/no habit, open Detail: the calendar shows a **check** on the day you marked, and only that day, in light and in dark. A daily yes/no habit keeps its filled day with a dot. In the first, partly filled week of a month the check sits on the right day.
- [x] The check is whole (pass)
  - **How:** look closely at that check, at the default Display size and at the largest one: no edge of it is cut off, and it does not touch the number or the cell's outline (also when the marked day is today).
- [x] TalkBack says a marked day is done (pass)
  - **How:** with TalkBack on, focus the marked day of a weekly or monthly yes/no habit: it ends with **done**, not **has entries**. The days of a weekly count habit with logs still say **has entries**.
- [x] The day sheet of another day in the week says when it was done (pass)
  - **How:** tap another day of the same week: the sheet says **Done on Tuesday** (monthly: **Done on November 3**) and offers **Undo done**, not **Mark done**. Tap the marked day itself: only **Undo done**.
- [x] Undo from another day removes the mark and can be taken back (pass)
  - **How:** on that other day press **Undo done**: the sheet closes, the check leaves the calendar and **Entry deleted** shows at the bottom, not behind the sheet. Press **Undo**: the check is back on its original day. A mark in another week is untouched. A day of a week with no mark offers **Mark done**, adds the check on that day and keeps the sheet open. A daily habit's **Undo done** closes the sheet too.
- [x] A double tap does not move the mark (pass)
  - **How:** on another day of a marked week, double tap **Undo done** quickly: the sheet closes, the mark is removed and the day you had open is not marked. **Undo** brings it back on its original day.

## Icons

- [x] The icon picker is one line when closed (pass)
  - **How:** Home → **+**. The icons are a single line that ends with **More**, at the default Display size and at the largest one (Settings → Display → Display size and text). The line never wraps; at the largest size it holds fewer icons.
- [x] The tiles fill each line and the closing button comes last (changed after the first run) (pass)
  - **How:** Home → **+**. The icons reach from the left to the right edge of the fields below, at the default and the largest Display size. Press **More**: every full line reaches both edges, the short last line keeps the same tile size, and the closing arrow is right after the last icon. Press it: back to one line ending with **More**.
- [x] The "?" is first, picked by default, and saves without an error (pass)
  - **How:** a new habit starts with the **?** first and selected. Name it, set a goal, **Save**: no icon message appears and the habit shows the "?". Pick another icon, then press the **?** to go back to it.
- [x] Open, pick and close (pass)
  - **How:** press **More**: the line above does not move and the rest of the icons list below it. Pick one from the list: the line stays as it was. Press **More** again: a picked icon that was not suggested now shows on the line, after the "?".
- [x] TalkBack reads the icons as choices (pass)
  - **How:** with TalkBack on, the icons are read as **Question mark**, **Book** and so on, each with its selected state, and **More** says whether it is expanded.

## Form text

- [x] Each amount shows an example for its measure (pass)
  - **How:** Home → **+**. For **Minutes**, **Count** and **Money**, the empty **Final goal** reads `e.g. 30`, `e.g. 20` and `e.g. 50`. Under **Cut down**, **Current amount** reads `e.g. 120`, `e.g. 10`, `e.g. 60` and **Limit** shows `0`. Under **Fixed**, **Target** reads `e.g. 20`, `e.g. 3`, `e.g. 50` and, after **Until**, **Final total** reads `e.g. 1000`, `e.g. 100`, `e.g. 1000`. The unit fields read `e.g. pages` and `e.g. page`. The examples are faint grey and disappear when you type.
- [x] The start tooltip is green (pass)
  - **How:** on a build-up form, type a **Final goal** and drag **Start at**: the bubble and its little arrow are the app's green with light text, in Light and in Dark (Settings → Appearance), and the text stays readable.
- [x] A blank singular is filled in, and asked for when needed (pass)
  - **How:** edit a count habit whose **Unit (one)** was left blank (an older one or one from a backup): it opens showing the singular (**page** for **pages**) and follows the plural as you type. Clear **Unit (one)** yourself and press **Save**: it reads **Say what one of them is, like page.** while **Unit (many)** keeps its own message.
