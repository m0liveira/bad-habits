# feat/polish-settings: polish batch 5

How to run the app and set up the phone: see [README.md](README.md).

JS reload only: no native changes, the current development build works. Start it with `npx expo start --dev-client -c`.

**Protect your real data first:** before anything that changes your real habits, export a backup in Settings and save it **outside the app** (Files or Drive). Clearing the app's storage or reinstalling also deletes the copy behind **Restore previous data**, so that file is the only way back.

## Settings

- [ ] Titled cards
  - **How:** open Settings. Below the title there are cards, top to bottom: **Preferences** (Currency, Week starts on, Theme), **Reminders** (Evening check, and its time while it is on), **Year in review** (only when a year has a review), **Your data** (Export, Import, and Restore previous data when a copy exists) and **About** (the version, and **Developer gallery** in a development build). No title appears twice: **Backup** is gone, and **Year in review** shows once.
- [ ] Both themes
  - **How:** switch **Theme** between Light and Dark. Each card has a visible edge, the titles are readable and the segmented controls stand out from the card.
- [ ] Large font and 320dp
  - **How:** at 130% font and at the largest size (or a narrow screen, 320dp wide), check Preferences: the four currencies (**€ EUR**, **$ USD**, **£ GBP**, **R$ BRL**) are all readable with no text cut off, and the Evening check text and switch do not overlap. The whole page scrolls to the About card.
- [ ] Nothing changed in what the rows do
  - **How:** change Currency, Week starts on and Theme, turn the Evening check off and on and edit its time. Everything still saves, and **Export backup** and **Import backup** still open as before.
- [ ] TalkBack
  - **How:** swipe through: each card title is announced as a heading, then its rows. In Reminders the switch reads **Evening check**. About reads **Version** and its number.

## Year rows

Needs a year with a review. Use a backup of test data, or a development build with test habits that were logged for at least 14 days in an earlier year.

- [ ] One row for the latest year
  - **How:** in **Year in review** there is a single row, **Your <year>**, for the newest year with a review, and tapping it opens that year's review. From **Dec 26** (and through January) the closing year leads; before Dec 26 the newest earlier year does.
- [ ] Earlier years opens in place
  - **How:** when more than one year has a review, an **Earlier years** row with a chevron sits under it. Tap it: the other years appear in that card, newest first, and the chevron turns. Tap again: they hide. Each opens its review.
- [ ] Closes on another tab, stays open after a review
  - **How:** open **Earlier years**, then tap **Today** or **Completed** and come back to Settings: it is closed again. Open it again, tap a year to open its review and go back: the years are still open.
- [ ] One year only
  - **How:** with a single year with a review there is no **Earlier years** row. With none, there is no Year in review card at all.
- [ ] TalkBack
  - **How:** **Earlier years** reads as a button that is collapsed or expanded.

## Completed

Use test habits for these.

- [ ] Restart and Restore say the habit
  - **How:** with TalkBack on, focus **Restart** (Completed tab) and **Restore** (Archived tab): they read **Restart <habit name>** and **Restore <habit name>**. The visible text still says only **Restart** and **Restore**.
- [ ] The buttons still stand apart
  - **How:** **Restart** opens the restart form and **Restore** returns the habit to Today. Neither opens the habit's detail, and the card still opens it when tapped elsewhere.
