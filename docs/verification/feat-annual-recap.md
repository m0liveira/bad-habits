# feat/annual-recap: year in review

How to run the app and set up the phone: see [README.md](README.md).

This round adds a native module (`react-native-view-shot`, for the share images), so first make and install a new development build: `npx eas-cli build --profile development --platform android`, then `npx expo start --dev-client -c`. The old build opens the recap but cannot share a card.

**Seed a past year (do this first):** Settings → **Developer gallery** → **Seed a past year (writes data)**. It adds "Seed: reading" (created Jan 1 of last year, about 200 days logged last year and 40 this year) and "Seed: coffee" (a cut-down habit, never counted as showing up). Back in Settings, **Year in review** now lists last year.

**Preview with your real data (no date change, no writes):** Settings → **Developer gallery** → **Preview this year's recap (your data, no writes)**. It plays this year's recap so far from your own habits, even before Dec 26 and with fewer than 14 days. It needs at least one day with an entry on a build-up or fixed habit. Use it for everything under "Playing", "What the cards show" and "Sharing a card". Only the "Opening by itself" checks still need the date change below.

- [ ] The preview opens on the intro card with your real numbers, and closes back to the gallery.
- [ ] It doesn't mark the year as shown: when the window opens on Dec 26, the recap still opens by itself.

**Changing the phone date** (for the auto-open checks): Settings → System → **Date & time** → turn **Set time automatically** off → **Date** → pick the day. Swipe Bad Habits away from Recents before opening it on the new date. Turn the automatic time back on when you finish.

## Opening by itself

- [ ] From Dec 26 the closing year opens by itself once, right after startup
  - **How:** seed a past year, then set the date to **Dec 26** of this year and open the app: this year's review opens over Today (it has about 40 days, enough for a review). Close it. Swipe the app away and open it again: it does not open a second time.
- [ ] In January it opens last year's review, up to Jan 31
  - **How:** from a fresh seed (Settings → Apps → Bad Habits → Storage and cache → **Clear storage**, then seed again), set the date to **Jan 31** of next year and open the app: the review of the year that just closed opens. Close it and reopen the app: it stays closed.
- [ ] On Feb 1 (and on Dec 25) nothing opens by itself
  - **How:** clear storage and seed again, set the date to **Feb 1**, open the app: Today shows and no review opens. Repeat with **Dec 25**. The reviews still play from Settings → **Year in review**.
- [ ] Closing early still counts as shown
  - **How:** in the window, let the review open by itself and press **Close** on the first card. Reopen the app: it does not open again.
- [ ] A share link opened during the window wins over the review
  - **How:** clear storage and seed again, set the date to Dec 26, and with the app swiped away tap a `badhabits://share?h=…` link (Detail → **Share** → **Send link**, sent to yourself): the New habit form opens and no review appears on top. Open the app again later from the launcher: now the review opens by itself.
- [ ] A notification tap during the window wins over the review
  - **How:** clear storage and seed again, set the date to Dec 26, set a reminder 2 minutes ahead and swipe the app away. Tap the reminder when it arrives: the habit opens and no review appears on top. Open the app again later from the launcher: now the review opens by itself.
- [ ] A warm resume into the window opens the review over a tab, never over another screen
  - **How:** clear storage and seed again, set the date to **Dec 25** and open the app on Home. Press the Home button (do not swipe the app away), set the date to **Dec 26** and bring Bad Habits back from Recents: the review opens by itself over Home. Repeat from a fresh seed, but leave the app on a habit's Detail screen before switching apps: on return no review appears; go back to Home, then press Home and return again the next day (Dec 27): now it opens. While the app stays open across midnight on Dec 25, it also opens at 00:00 if a tab is showing.
- [ ] The development build still opens the review by itself
  - **How:** on the dev build (opened from the launcher, connected to `npx expo start --dev-client`), run the Dec 26 check above: the review opens. A start link from the development launcher must not block it.

## Playing

- [ ] The story plays, and tap, hold and close work
  - **How:** Settings → **Year in review** → **Your <last year>**. Cards advance by themselves every few seconds, with the bars at the top filling. Tap the right side: next card; the left side: previous card. Hold a finger on a card: it pauses and stays put when you let go mid-card; release and it carries on. **Close** (top) leaves to Settings.
- [ ] The last card offers **Watch again** and **Done**
  - **How:** play to the summary card. **Watch again** starts from the intro; **Done** leaves.
- [ ] TalkBack: nothing advances on a timer, Next/Back buttons show, and each card reads its stat in one sentence
  - **How:** turn on TalkBack (volume keys shortcut), open a review, wait 15 seconds: the card does not change. Swipe to **Next** and double tap to move on; **Back** goes back. On each card TalkBack reads one full sentence, such as "212 days you showed up for at least one habit." After each **Next** or **Back**, TalkBack reads the new card's sentence straight away, without swiping back to the card.
- [ ] Reduced motion: no timer, Next/Back buttons, everything in its final state
  - **How:** Settings → Accessibility → Color and motion → **Remove animations** on. Open a review: numbers show their final value with no count-up, the staircase is already grown, nothing slides, and cards wait for **Next**. Turn it back off afterwards.
- [ ] At 1.3x font every card's text fits
  - **How:** font size two notches above default (130%). Play the review through: no sentence is cut off or overlaps the bars or buttons.

## What the cards show

- [ ] A year with under 14 days shown up is not listed
  - **How:** on a fresh install, set the phone date to Dec 1, create a daily habit, and log it on 13 different days, moving the phone date one day forward between logs (Dec 1 to Dec 13). Set the date to Dec 26 and open the app: Settings has no **Year in review** section and no review opens. Log it once more on Dec 26 (14 days): the section shows **Your <year>**.
- [ ] Cut-down habits never count as showing up and never reach the top 3
  - **How:** in the seeded review, "Seed: coffee" is not on any top-habit card and is not the best run; it appears only on **Within your limit** ("… days within your limit: Seed: coffee."). Its cups are never shown as an achievement.
- [ ] The comparison card shows its kind line
  - **How:** with the seed, set the date to Dec 26 of this year and play this year's review: the **Compared with <last year>** card shows days, entries and level ups side by side, with "A steadier rhythm comes and goes. You kept going." (fewer days than last year). It never reads as a telling-off.

## Sharing a card

- [ ] The share image actually draws on Android
  - **How:** on any card press **Share**, pick Files (**Save to device**) and open the saved PNG: it shows the card (colour block, the stat, a small "Bad Habits · <year>" footer, no bars, buttons or close), not a blank or black image.
- [ ] The share sheet offers chats and Files
  - **How:** press **Share** on the summary card: the Android share sheet lists chat apps (WhatsApp, Messages) and Files / Drive. Send it to yourself in a chat: the image arrives and matches the card.
- [ ] The card text fits the share image at 1.3x font
  - **How:** at 130% font size, share the summary card and a top-habit card with a long habit name to Files: open the PNGs, nothing is cut off.
- [ ] The image looks the same in light and dark
  - **How:** share the same card with Settings → Theme → **Light**, then with **Dark**: the two PNGs have the same colours.
