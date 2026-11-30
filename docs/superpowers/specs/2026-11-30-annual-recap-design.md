# Bad Habits: annual recap design

Date: 2026-11-30. Status: decided in conversation and after a builder check; pending the author's approval of this document.

## 1. Intent

The spec's phase 3 promised an annual recap ("In 2026 you read 94 hours…"). The author wants a Spotify-Wrapped-style year in review: a story of animated cards, one stat per card, that **opens by itself around the end of December** and can be **watched again any time**, with cards that can be **shared as images**. It should celebrate what happened during the year (completions, growth, consistency) and treat missed days with positive reinforcement, never shame. When the previous year has data, the recap compares the two years.

Roadmap context: the home-screen widget (spec phase 2) is dropped for now. After the recap come a final app-wide polish round, then a feature brainstorm.

## 2. Goals, non-goals, anti-goals

Goals
- A recap for each calendar year (Jan 1 – Dec 31, local dates) with enough data, built **only from stored history** through `evaluate()` and the logs, never stored.
- A full-screen story of cards, animated, tap-through, each card shareable as an image.
- Opens by itself once per year in the end-of-year window; listed in Settings for re-watching any year.

Non-goals
- New stored data beyond one bookkeeping setting per year (§5.6); engine changes; editing anything from the recap.
- Custom recap periods (monthly recaps, arbitrary ranges); recaps of a single habit; notifications announcing the recap.
- Music, video export, or a multi-card image.

Anti-goals (failure even if it works)
- Shaming copy, or counting the bad thing a cut-down habit tracks as an achievement ("You smoked 400 cigarettes"). MASTER §7.
- A recap that "never finishes": with many habits the story must stay short (top 3 only, see §5.3).
- Cards that are unreadable (contrast), unreachable with TalkBack, or that move on before a TalkBack or reduced-motion user is done.
- Empty or zero cards ("You finished 0 habits"): a card with nothing worth saying is skipped.

## 3. Constraints

- All `CLAUDE.md` rules: pure `src/domain/` (the recap stats are a pure function there or in a pure `*Model.ts`), state only from `evaluate()`, strings in `src/i18n/en.ts`, tokens via `useTheme()` (no raw hex in components), Repository for any write, `ConfirmDialog` not `Alert`.
- Dates are local `YYYY-MM-DD`; date math with the existing `periods.ts` helpers.
- Animations with the installed `react-native-reanimated` and `react-native-svg`; honour the existing `src/ui/motion.ts` reduced-motion handling.
- One new native module, `react-native-view-shot` (via `npx expo install`), for the share image; sending it uses the installed `expo-sharing`. This needs a new EAS development build.
- Card colours must pass the WCAG check in `design-system/bad-habits/contrast.py` (CI runs it); light text on the amber/clay shades may fail as-is.
- Android first; iOS must still build.

## 4. Approaches (decided)

How cards are drawn and turned into images:
- **A. App's own components + Reanimated + SVG, view-shot for images (picked).** Reuses the app's text, theme and accessibility; one small new module. Look limited to shapes, gradients and motion, which is enough here.
- B. Skia canvas cards with Skia snapshots: richer effects, but a large native library and cards that lose the app's text, theming and TalkBack support.
- C. Lottie animations: needs hand-made animation files; poor fit for data-driven numbers.

How a habit makes the top 3 (decided): **A. most days shown up** (see §5.2), over "closest to final goal" (favours December habits) and "most entries" (favours many small logs).

Card look (decided from mockups): **B. Colour blocks.** Each card is filled with one colour from the app's palette (green, amber, clay…) with soft translucent shapes floating behind, light text, Lora for the big numbers. Over "calm journal" (too quiet) and "night glow" (always dark).

## 5. Decisions

### 5.1 Which years have a recap

- A year has a recap when it has **at least 14 days shown up** (§5.2) across all habits, archived and completed ones included. Cut-down habits do not count towards this.
- The **current** year's recap becomes available on **Dec 26**; until Dec 31 it covers Jan 1 (or the start, below) up to today, and from Jan 1 it covers the full year. It is recomputed each time it opens, never stored.
- **First year:** when the first habit was created during that year, the recap says "since <Mon D>" (the earliest habit's `createdOn`) instead of "this year". Example: "since Nov 26".

### 5.2 Shared rules

These were settled with the author after the builder check. Builder: put each in one pure function so every card uses the same rule.

- **Day shown up:** a day with at least one log entry on a **build-up or fixed** habit. Cut-down habits never count as showing up (a good cut-down day needs no entry, so counting it would fill almost every day and crowd out everything else). For a habit, its days shown up are the same rule restricted to that habit; this ranks the top 3.
- **Cut-down habits** get their own card instead (§5.3 card 7). Their logged amounts are never shown as an achievement anywhere.
- **Entries:** the number of log rows (not summed values) on build-up and fixed habits. Cut-down logs are left out.
- **Which year a period belongs to:** the year its last day falls in (a week Dec 29 – Jan 4 belongs to the new year). Periods still `in_progress` are left out (relevant to the current year's recap from Dec 26).
- **Streak rule:** the engine's own rule (`stepStreak`: one miss pauses, a second consecutive miss resets; `skipped` and `warmup` pass through as in the engine), run over the habit's periods that belong to the year, so it reads like the streak on Detail. Only build-up and fixed habits have a best streak: a cut-down habit's run of within-limit days would read as the bad habit being the achievement, and the within-limit card already celebrates it.
- **Comeback:** a `miss` period followed by a `good` period of the same habit, with any `skipped` or `warmup` periods in between ignored. Applies to build-up and fixed habits.
- **Completed habit:** a habit whose `completed` decision falls in the year (the Completed tab). Reaching a final goal and raising it is not a completion.
- **Growth:** levels climbed in the year = the number of `level_up` events in the habit's year periods, for build-up and cut-down habits. Target changes made by editing a revision are not growth.

### 5.3 The cards, in order

A card whose stat is zero or missing is skipped. Example copy is the voice to keep; exact wording is the builder's, in `en.ts`.

1. **Intro**: "Your 2026 in habits" (or "since Nov 26").
2. **Days you showed up**: total days shown up (§5.2). "31 days you showed up for at least one habit."
3. **Your top 3**: one card per build-up or fixed habit, the three with the most days shown up (ties: more entries, then the habit's sort order). Each shows the habit's icon and name, its days shown up, and its year total in its own unit via `formatAmountUnit` ("2,140 pages", "48 h", "€320"); check habits show days done. Fewer than three such habits → fewer cards.
4. **Best streak**: the longest streak (§5.2 rule) of any one build-up or fixed habit within the year, in that habit's period ("21 days in a row of Reading", "8 weeks in a row of Gym").
5. **Comebacks**: the number of comebacks (§5.2) across habits. "You came back 14 times after a missed day. That's the habit too." Never shows the miss count on its own.
6. **Levels and completions**: level-ups reached in the year (all kinds) and habits completed in the year (§5.2). One card; either half can be absent.
7. **Within your limit**: only when the year has cut-down habits. Days within the limit across them (a day counts when it lies in a `good` period of that habit, per its period) and their names. "You stayed within your limit on 280 days: Coffee, Smoking."
8. **Biggest growth**: the build-up or cut-down habit with the most levels climbed in the year (§5.2; ties: the larger relative change of target, then sort order). Shown as its target at the start of the year (or its start, if created in the year) → its target at year end (or the last closed period): "Reading: 6 → 24 min a day", "Coffee: 5 → 2 a day", with a growing staircase. Skipped when no habit climbed a level.
9. **Strongest month**: the month with the most days shown up. "November was your strongest month: 24 days."
10. **This year vs last year**: only when the previous year also has a recap (§5.1). Side by side: days shown up, entries, level-ups, with a kind line for either direction ("More days than ever" / "A steadier rhythm comes and goes. You kept going.").
11. **Summary**: one card with the year's headline numbers (days shown up, top habit, best streak, level-ups). Expected to be the most shared.

### 5.4 Playing

- Full-screen story (its own route), progress bars at the top, one per card.
- Tap the right side to go forward, the left to go back, hold to pause; a close button leaves. The last card offers "Watch again" and "Done".
- Cards advance by themselves every few seconds (builder's call, ~6 s) **unless TalkBack is on or reduced motion is on**; then nothing advances on a timer and each card has visible Next/Back buttons.
- Entry animations per card: numbers count up, staircases grow, shapes drift and cards slide in. Under reduced motion everything shows in its final state.
- Each card has an accessibility label reading the full stat in one sentence.

### 5.5 Sharing a card

- Each card has a **Share** button. It renders a share version of the card (no progress bars, buttons or close, with a small "Bad Habits · 2026" footer) off-screen at story size (1080×1920), captures it with view-shot to a PNG in the cache, and opens the share sheet (`expo-sharing`), which also offers saving.
- The share image always uses the colour-block look; it does not depend on the app's light/dark theme.

### 5.6 Opening by itself and finding it again

- On launch (after the normal startup), **from Dec 26 to Jan 31**, if the recap of the year being closed (the current year in December, the previous year in January) exists and has not been auto-shown, it opens once. A setting key per year (e.g. `recap.autoShown.2026`) records that it was shown. This is device bookkeeping: it is **not** included in backups (like the notification keys), so `isIncludedSettingKey` must stay false for it.
- If it isn't shown in the window (app not opened), it simply waits in Settings.
- Settings gets a **Year in review** section listing every year with a recap, newest first; tapping one plays it. The section is hidden when no year has a recap.

### 5.7 Colours

- A small set of card colours drawn from the palette (green `primary`, amber `behind`, clay `miss`, plus darker shades as needed), added as tokens (e.g. `recap.*`) in `tokens.json` so they are checked by `contrast.py` with the card's light text. Shades that fail are darkened until they pass. The same colours are used in both themes.
- Cards cycle through the colours in a fixed order so neighbouring cards differ.

## 6. Left to the builder

- Exact card copy (kind voice, MASTER §7), animation timings and shapes.
- Where the pure stats function lives (e.g. `src/domain/recap.ts` or `src/features/recap/recapModel.ts`) and its shape, as long as it is pure and fed by `evaluate()` results plus logs.
- How the story route and the auto-open fit into `StartupGate`/`AppStack` (mirror how the first-launch permission prompt runs after startup).
- Off-screen rendering technique for the share image.
- Tests: the stats function on fixtures (first year, a full year, a cut-down habit that never counts as showing up and gets the within-limit card, a year under 14 days, ties in the top 3, a year with no level-ups, a week crossing New Year, an open period on Dec 26, a streak paused by one miss, a comeback across a skipped period, the year-vs-year card present/absent); the auto-open window (Dec 25 no, Dec 26 yes, Jan 31 yes, Feb 1 no, once per year); the Settings list; reduced motion and TalkBack disabling auto-advance; the share button calling capture and share; the recap key not entering backups.
- A device checklist `docs/verification/feat-annual-recap.md` with How notes (including setting the phone date to test the window, and a `__DEV__` seed with a full past year so the comparison card can be seen).
