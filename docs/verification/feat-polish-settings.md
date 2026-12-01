# feat/polish-settings: polish batch 5

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Settings

- [x] Titled cards (pass)
  - **How:** open Settings. Below the title there are cards, top to bottom: **Preferences** (Currency, Week starts on, Theme), **Reminders** (Evening check, and its time while it is on), **Year in review** (only when a year has a review), **Your data** (Export, Import, and Restore previous data when a copy exists) and **About** (the version, and **Developer gallery** in a development build). No title appears twice: **Backup** is gone, and **Year in review** shows once.
- [x] Both themes (pass)
  - **How:** switch **Theme** between Light and Dark. Each card has a visible edge, the titles are readable and the segmented controls stand out from the card.
- [x] Large font and 320dp (pass)
  - **How:** at 130% font and at the largest size (or a narrow screen, 320dp wide), check Preferences: the four currencies (**€ EUR**, **$ USD**, **£ GBP**, **R$ BRL**) are all readable with no text cut off, and the Evening check text and switch do not overlap. The whole page scrolls to the About card.
- [x] Nothing changed in what the rows do (pass)
  - **How:** change Currency, Week starts on and Theme, turn the Evening check off and on and edit its time. Everything still saves, and **Export backup** and **Import backup** still open as before.
- [x] TalkBack (pass)
  - **How:** swipe through: each card title is announced as a heading, then its rows. In Reminders the switch reads **Evening check**. About reads **Version** and its number.

## Year rows

Needs a year with a review. Use a backup of test data, or a development build with test habits that were logged for at least 14 days in an earlier year.

- [x] One row for the latest year (pass)
  - **How:** in **Year in review** there is a single row, **Your <year>**, for the newest year with a review, and tapping it opens that year's review. From **Dec 26** (and through January) the closing year leads; before Dec 26 the newest earlier year does.
- [x] Earlier years opens in place (pass)
  - **How:** when more than one year has a review, an **Earlier years** row with a chevron sits under it. Tap it: the other years appear in that card, newest first, and the chevron turns. Tap again: they hide. Each opens its review.
- [x] Closes on another tab, stays open after a review (pass)
  - **How:** open **Earlier years**, then tap **Today** or **Completed** and come back to Settings: it is closed again. Open it again, tap a year to open its review and go back: the years are still open.
- [x] One year only (pass)
  - **How:** with a single year with a review there is no **Earlier years** row. With none, there is no Year in review card at all.
- [x] TalkBack (pass)
  - **How:** **Earlier years** reads as a button that is collapsed or expanded.

## Delete all data

**Before you start:** export a backup and keep it **outside the app** (Files or Drive). Check that the file is there. These steps delete what is on the phone; the copy behind **Restore previous data** is replaced by each deletion.

- [x] The button (pass)
  - **How:** Settings → **Your data**: **Delete all data** is the last row, red with readable text in Light and in Dark. With no habits on the phone it is dimmed and does nothing.
- [x] Cancel (pass)
  - **How:** tap it: **Delete all data?** says that habits, history and settings go, and that a copy is saved on this phone first. **Delete** stays off until you type **delete**. Type it and tap **Cancel** (then again with the phone's Back, and by tapping outside): nothing changed, and opening it again asks for the word again.
- [x] Delete (pass)
  - **How:** note a few habits and their streaks, set Currency, Theme and the Evening check time to something unusual, and close a group on Today. Tap **Delete all data**, type **delete**, tap **Delete** twice quickly. You stay on Settings, which says **Everything was deleted. A copy is saved on this phone.** Today and Completed are empty, nothing crashes.
- [x] Settings reset (pass)
  - **How:** right after it, Currency is **€ EUR**, weeks start on Monday, Theme is System, and the Evening check is on at **21:30** (the time field shows it without leaving the screen). Repeat with a half-typed or invalid time in that field: it goes too, with its error. The message is gone when you visit Today and come back.
- [x] Restore previous data (pass)
  - **How:** **Restore previous data** is there with today's date. Tap it, check the number of habits and entries it names, type **replace**, tap **Replace**. Habits, history, streaks and the settings you changed are back.
- [x] The copy is the one on disk (pass)
  - **How:** after the restore, **Restore previous data** still offers a copy with the date it was saved. Go to Today and back to Settings: it is still right.
- [x] A reminder never rings (pass)
  - **How:** set a test habit's reminder two minutes ahead and the Evening check three minutes ahead, then Delete all data and put the phone aside. Neither arrives. Repeat, leaving the app right after the deletion.
- [x] A reminder that already arrived (pass)
  - **How:** leave a test habit's reminder in the shade, Delete all data, then tap **Done** on it: nothing is logged and Today stays empty. For one that opens the habit, the page says **This habit could not be found.**
- [x] Large font (pass)
  - **How:** at the largest font size the whole dialog, its field and both buttons can be reached with the keyboard open.
- [x] TalkBack (pass)
  - **How:** the button reads **Delete all data, button** (and disabled with no habits). The dialog starts on its title, the field reads **Type "delete" to confirm**, and the result message is read out by itself.
- [x] Put your data back (pass)
  - **How:** import the backup you exported (after the reminder steps, **Restore previous data** holds test habits). Check it is all there.

## Completed

Use test habits for these.

- [x] Restart and Restore say the habit (pass)
  - **How:** with TalkBack on, focus **Restart** (Completed tab) and **Restore** (Archived tab): they read **Restart <habit name>** and **Restore <habit name>**. The visible text still says only **Restart** and **Restore**.
- [x] The buttons still stand apart (pass)
  - **How:** **Restart** opens the restart form and **Restore** returns the habit to Today. Neither opens the habit's detail, and the card still opens it when tapped elsewhere.

## Year review: last card

First export a backup and keep it outside the app. Open the review from the Developer gallery's preview (or a year with a review). JS reload only.

- [x] The corner replays on the last card (pass)
  - **How:** let the review play, or tap through, to the last card (**Bad Habits · <year>**). The **×** in the top right is now a circular arrow. Tap it: the review starts again from the first card, and the **×** is back there. On every other card the **×** closes the review.
- [x] Done and Share fill the width (pass)
  - **How:** on the last card **Done** sits above **Share**, both as wide as the screen's margins, and there is no **Watch again** button. **Share** sends the last card as before. **Done** leaves the review.
- [x] Leaving with Done and Back (pass)
  - **How:** on the last card the left third of the screen goes to the previous card, the right two-thirds does nothing (so the text can be scrolled there), and Android's Back button closes the review. Other cards still go on with a tap on the right two-thirds. A drag up or down that starts in the left third does not go back a card (it does not scroll either: scroll the text from the right two-thirds).
- [x] Large font (pass)
  - **How:** at the largest font size, on the last card, the summary text sits between the progress bars and the buttons with a gap, never under either. If it is too tall it scrolls (drag it up and down) instead of running under **Done**. Other cards look as before. Do the same on a small phone if you have one.
- [x] Reduced motion (pass)
  - **How:** with animations off, the last card shows **Done**, **Share** and **Back** stacked, all reachable, and the card text stays clear of them. **Back** returns to the previous card.
- [x] TalkBack (pass)
  - **How:** the corner button reads **Watch again, button**. Activate it: the first card is read out like any other card change. The last card is read once, as one sentence, not twice. **Done**, **Share** and **Back** are all reachable by swiping.
- [x] The growth line says the period (pass)
  - **How:** on a card about a habit that levelled up, the line ends with the period: **... from 6 min to 30 min a day** (or **a week**, **a month**). With one level up it reads **level up**, not **level ups**.

## Year review: share and opening

First export a backup and keep it outside the app. Open the review from the Developer gallery's preview (or a year with a review). JS reload only.

- [x] The image is sharp (pass)
  - **How:** on a card with a habit icon (**Your top habit**), tap **Share** and save the image (Files, Photos or Drive). Its details say **1080 × 1920**. Zoom in: the edges of the text, the number and the icon are clean, with no blur. If your phone has a screen resolution setting, do it again on the other resolution: the same size, and it looks the same.
- [x] The largest font size (pass)
  - **How:** set Android's font size to the largest, share the same card and compare the two images: the text is the same size in both, and the story on the phone still uses the large text. Set the font size back.
- [x] The footer (pass)
  - **How:** share the cards with the most text: a habit with a long name, **Compared with <year>** (needs two years) and the growth card. **Bad Habits · <year>** sits below the content on the left, never over it. The last card's image shows **Bad Habits · <year>** only once, at the top of the text.
- [x] Nothing flashes on screen (pass)
  - **How:** while the image is prepared the card stays still on screen; no larger copy of it appears. Cancel the share sheet: the story goes on and **Share** works again.
- [x] A share that fails (pass)
  - **How:** hard to cause on a phone; covered by tests (a kind message, the error in the development log, and the story goes on).
- [x] The review opens when you come back to a tab (pass)
  - **How:** this depends on the date, so it is covered by tests unless the phone's date is between **Dec 26 and Jan 31**. If it is, and this year's review has not opened by itself yet: set a reminder on a habit with an amount, swipe the app away and tap the reminder. The habit opens with no review over it. Go back to Today: the review opens once. Close it and switch tabs, open a habit and come back: it does not open again. The same holds after starting the app from a shared-habit link (close the form to reach Today).
- [x] A level-up waiting when the review opens by itself (pass)
  - **How:** only between **Dec 26 and Jan 31**, before this year's review has opened by itself, with a level-up waiting on Today. Open the app: the review and the level-up sheet can both be closed, in whichever order they show, and the sheet isn't stuck: Today answers taps afterwards.

## Mockup data

**Before you start:** export a backup and keep it **outside the app** (Files or Drive). Check that the file is there. The button replaces what is on the phone; mockup reminders can ring while it is loaded. JS reload only, development build only.

- [x] The button and Cancel (pass)
  - **How:** **Settings → Developer gallery**. The two seed buttons are gone; **Load mockup data (replaces your data)** is there instead. Tap it: the dialog says your data is saved first, that it replaces any earlier copy, where to bring it back, and that anything you log meanwhile is lost then. **Cancel** (and Back, and a tap outside) changes nothing.
- [x] Load (pass)
  - **How:** set Currency, Theme and Week starts on to something unusual. Tap the button, then **Load** twice quickly. The button is off while it loads, then says **Mockup data loaded. Your data is saved: Settings, Restore previous data.** The settings you set are as you left them.
- [x] Today (pass)
  - **How:** go to Today: exactly one level-up sheet shows (**Practice guitar**) and it doesn't come back after **Keep going**. All three tabs have habits: behind (Gym), on pace (Run, unless today ends the week; Side project, unless today ends the month), done (Read, Floss), over the limit (Takeaway), within it (Coffee), in progress with several entries (Drink water). Three cards wait for a finish choice: **Push-ups**, **Phone in bed** and **Finish twelve books**; open each finish screen. No name says Seed.
- [x] Detail (pass)
  - **How:** open **Meditate** (a paused gap in the calendar, back today), **Spanish** (restarted), **Lights out by 11 pm** (missed yesterday), **Coffee** (what was avoided, several entries on yesterday), **Holiday fund** (a total), **Stretch** (the "?" icon) and **Call my parents and ask about their week** (the long name). Look through History, the journey, the total and the reminder text of **Read**.
- [x] Weeks (pass)
  - **How:** load once with weeks starting on Monday and once on Sunday (the second load says your earlier copy is still in Settings, Restore previous data). The weekly habits follow the setting each time.
- [x] Completed and Archived (pass)
  - **How:** each tab has two years.
- [x] Year in review (pass)
  - **How:** Settings shows the latest year and **Earlier years** with more. Open last year's: every card is there, the comparison with the year before too.
- [x] Look through every screen (pass)
  - **How:** both themes, the largest font, and TalkBack where it changed in this branch.
- [x] Delete all with it on (pass)
  - **How:** **Delete all data** says this is mockup data and no copy is saved. Delete: the phone is empty, and **Restore previous data** still offers your real data's copy.
- [x] Load again, then a habit of your own (pass)
  - **How:** load (the dialog says no copy is saved, as there are no habits). Add a habit, then try **Delete all data** and **Load mockup data**: both refuse, say your data is in Restore previous data, and nothing changed. Delete that habit: Delete all works again (Cancel it).
- [x] Restore (pass)
  - **How:** **Restore previous data**, type **replace**. Compare with your real habits: the same habits, streaks, history and settings. Without reopening the app, no mockup reminder arrives.
- [x] Notification check (pass)
  - **How:** in the gallery tap **Run notification check**: **Schedule one in 60 s** is listed after **Apply the app schedule**. Leave the app right away and don't come back for a minute: **Test: 60 s** arrives.

## Old notifications

- [x] Delete all scheduled notifications (pass)
  - **How:** Settings → Developer gallery → **Delete all scheduled notifications**. The line under it says how many it found (with their titles) and **0 left**. Leave the app and come back: **Scheduled vs plan (read-only)** shows only your habits' reminders, all **ok**.
