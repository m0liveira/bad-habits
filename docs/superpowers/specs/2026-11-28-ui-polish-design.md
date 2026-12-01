# Bad Habits: UI polish round (phase 1.5) design

Date: 2026-11-28. Status: decided in conversation and after a builder check; pending the author's approval of this document.
Source: the author's notes from the first device run (`docs/verification/notes.md`), decided screen by screen with mockups (`.superpowers/brainstorm/1234-1795842530/content/`, git-ignored: `home-cards.html`, `home-layout.html`, `detail-layout.html`, `form-layout.html`).

## 1. Intent

After a week of daily use on the author's Pixel, the app works but reads as confusing in places: card labels don't say what is being counted or how far along the habit is, the Detail page's middle section is unclear ("I have no idea what it is"), and the form feels loose. This round makes every screen answer the author's questions at a glance, in the existing Calm journal style. It is also a portfolio piece, so the result must look deliberate and stay as well tested as phase 1.

What a card must tell the author on a busy day (their words): how much is done toward the period goal, a live percentage of the final goal, and how much is needed to stay on track.

## 2. Goals, non-goals, anti-goals

Goals
- Clearer Home: period tabs, kind headings, cards with explicit units and a final-goal percentage.
- A Detail page in a sensible order with a "next level" row that explains itself.
- A grouped, tidier create/edit form with an icon picker and a counting unit.
- Consistent touch feedback, a floating navbar, custom delete popup, empty-state illustrations, better spacing.

Non-goals
- No engine changes: thresholds, ladders, miss rules and `evaluate()` stay as they are. New numbers on screen (percentages, "left") are derived from existing `HabitState` in view-models.
- No new features from the phase-2 list (annual recap, backup/QR sharing).
- No iOS-specific design work; iOS must still build and render.

Anti-goals (a failure even if it works)
- Shaming or alarming copy, or red for anything except delete and form errors.
- Losing or corrupting any existing habit, log or decision during the icon conversion.
- A screen that looks busier than today.
- Breaking TalkBack labels, 48dp touch targets, font scaling to 1.3x, reduced motion or dark mode.

## 3. Constraints

- Everything in `CLAUDE.md` still holds: domain stays pure, state is derived only by `evaluate()`, all writes through `Repository`, migrations only via `npm run db:generate` (a data backfill may use `drizzle-kit generate --custom`, as R18 did), tokens via `useTheme()` with no raw hex in components, all copy in `src/i18n/en.ts`, kind copy per MASTER §7.
- Android first; checked on the author's Pixel (Android 17, expanded dark theme on). Native changes need a new EAS development build.
- Tests: unit tests for view-models and the migration, RNTL screen tests, CI green (typecheck, lint, format, jest with the 95% engine coverage gate, both TZ runs, contrast check).
- Icons come from `lucide-react-native` (already a dependency), drawn as line icons in the navbar's style. No emoji in the UI.

## 4. Approaches (decided)

- **A. Shared pieces first, then screen by screen (picked).** Data changes (icon, counting unit), the ripple, segmented tabs, dialog, icon picker, illustrations and spacing first; then Home with the navbar, Detail, Form, Completed, with a device check after each screen. Picked because the data changes touch every screen, so no screen is built twice.
- B. Screen by screen from the start: a finished screen sooner, but Home would need throwaway icon/unit handling and the ripple would land piecemeal.
- C. Everything in one pass: fastest to plan, but feedback only at the end, which is how the phase-1 sheet and notification bugs went unseen.

## 5. Decisions

### 5.1 Data

- **Icon instead of emoji.** Each habit stores an icon key (a lucide icon name from the app's curated set, or `"unknown"` for the "?" icon). Required in the form; a new habit starts on "?" and cannot be saved until a real icon is picked (error copy in the soft red, e.g. "Pick an icon for your habit.").
- **Converting existing habits:** common emoji map to a matching icon (📖/📚 → book, 🍷 → wine, 💪 → dumbbell, 🏃 → footprints or running, 💧 → droplet, 💰/🐷 → piggy bank, 🧘 → flower/lotus, 🦷 → smile or similar, etc.). Anything unmatched becomes `"unknown"` ("?"), which the author can fix by editing. The mapping table and the migration mechanism are the builder's call, with tests; no habit, log or decision may be lost.
- **Counting unit.** Count habits store what they count ("pages", "sessions", "drinks"), required for `count` habits, free text, short (builder picks a sensible max length). Other measures have no unit field (minutes and money have theirs). Existing count habits get no unit; cards then show the plain number until the author edits them. The builder decides whether the form forces a unit on edit of an old habit.
- Notifications: reminder titles currently use `{{emoji}} {{name}}`; they become just the name.

### 5.2 Shared UI

- **Touch feedback ("ripple").** Soft green (`primarySoft`-based) ripple everywhere, clipped to the element's own shape and corner radius: a round button gets a round ripple, never a grey box around it. No lingering grey highlight while held. A habit card ripples as one surface (title and body are one press target), while its "+" button keeps its own ripple. Press haptics stay as they are.
- **Segmented tabs:** the Settings-style segmented control used as tabs (Home, Completed).
- **Custom popup** (dialog) in the app's style for confirmations; first use is Delete habit: title "Delete this habit?", body as today, buttons Cancel and Delete (Delete in `danger`).
- **Error colour:** a new softer red token for required marks and field errors (light and dark, passing the contrast check), distinct from `danger`, which stays the one strong red (Delete).
- **Empty-state illustrations:** simple line illustrations in Calm journal colours, made for this app (not copied), e.g. an open journal page for an empty Home tab, a small shelf for empty Completed tabs. Inline SVG via token colours, both themes. Exact drawings are the builder's call.
- **Spacing:** more space between sections on every page; bottom padding on scrolling pages so the floating navbar never covers the last item; a little padding under page headers.
- **Scroll bars** hidden on pages.

### 5.3 Navbar

- A floating bar about the width of a habit card, with **rounded corners like the cards** (not a full pill), above the gesture area, surface colour with the hairline border.
- Items: **Today** (home icon; it is the habits screen), **Completed** (award ribbon icon), **Settings** (gear). The selected item sits on a soft green rounded background; pressing shows the soft green ripple.

### 5.4 Home

Mockups: `home-layout.html` (option A), `home-cards.html` (option B).

- Header: "My habits", the date and the add button stay fixed; content scrolls under it and fades out beneath it.
- **Segmented tabs Daily / Weekly / Monthly**, each with a met count (e.g. "Daily 1/3"). Opens on Daily. A tab with no habits still shows, with an illustration and a line of copy.
- Inside a tab, headings **Build up / Cut down / Fixed** (only kinds that have habits). A heading may show a met count for build-up/fixed ("1 / 2 DONE"); cut-down has none.
- **Met habits sink** to the bottom of their heading and are slightly faded. Cut-down habits are never "met" (same rule as today).
- **Card (layout B):**
  - Row 1: icon (left) and name, with the **final-goal percentage under the name**; the button on the right: a rounded square (not a circle), showing "+" for every measure and a check mark only for Yes/No; the check fills when done.
  - The progress bar with the pace tick on weekly/monthly cards. The bar's amber "behind" colour and the tick show "on track right now"; the words never say "behind".
  - Under the bar: left "done / goal" with the unit (minutes "10 / 6 min", money "€40 / €100", count "12 / 20 reps", cut-down "2 / 4 max drinks", Yes/No "Completed" or "Working on it"); right: what is left in the period ("done today", "8 left today", "1 more this week", "€60 more this week", "2 left today" for cut-down, "1 over" when over the limit).
- **Final-goal percentage**, live (moves with each log):
  - Build up: this period's total ÷ final goal ("33% of 30 min", "33% of 3 / wk"); capped at 100%. *Update 2026-12-01: goal percentages are no longer capped (60 of 30 min reads 200%); see `2026-11-30-polish-round-design.md`. Cut-down progress toward its limit still stops at 100%.*
  - Cut down: how far the journey has come, (baseline − current level's max) ÷ (baseline − limit) ("20% toward 0"). It moves when the level changes, not with each log (builder-check call; the baseline comes from the revision in effect, since `HabitState` doesn't carry it).
  - Fixed with a final total: running total ÷ final total ("32% of €2,000"). Endless fixed: the streak instead ("streak 2 wk").
  - Yes/No: the streak ("streak 6 days"). A Yes/No habit with a final total shows "x% of total" instead, since that is its long-term goal (builder-check call).
- The old "Today" section label is gone (the tab says Daily).

### 5.5 Detail

Mockup: `detail-layout.html`, with the streak moved to the end.

Order, top to bottom:
1. Header: back, icon before the name, Edit. Under it, the **why** and the **identity** sentence together in muted italics, before Today (decided after the builder check), so the reason is in view before logging. Either is omitted when empty.
2. **Today** (or This week / This month for those periods): progress with "+", "left" text, the bar, and **the period's entries listed with edit and delete in place** (fixing a mistaken log without opening the calendar). Edit reuses today's entry editing; delete keeps the Undo snackbar.
3. **Levels** (staircase): passed levels light green, current level dark green with a dot on top, future levels track colour; no "You are here". Above it: "Started Nov 2" left, "Level 2 / 5" right. Values under the steps, current one emphasised. Cut-down still descends left to right.
4. **Next level** (replaces the 14 empty circles and "1 miss allowed"): label "NEXT LEVEL" with "4 / 14 good days" on the right, a thin segmented bar (one segment per needed good period), and a plain sentence: "10 more good days and you move up to 18 min. Missing one day won't reset this." (wording adapts to weeks/months, to finishing instead of levelling, and to a used miss). **The separate miss note card goes away**; its message is folded into this sentence (e.g. "Miss used, today counts. 10 more good days to 18 min."), and the counter-reset and level-drop messages likewise read here in the same kind voice (decided after the builder check). Fixed habits have no levels; they keep their total/streak view.
5. **History**: the calendar, unchanged (alignment already fixed).
6. **Streak row at the end**: "Streak 6 days" left, "Best 12 days" right, both muted.

### 5.6 Create / Edit form

Mockup: `form-layout.html`, with Save kept in the header.

- Header order unchanged: **Cancel** (muted grey) · title · **Save** (larger text than today, still in the header). No bottom save bar.
- Four grouped cards:
  - **About:** Icon (required), Name (required), Why.
  - **Goal:** Kind, Measure, **Counting** (count only, required), Every, the kind's amounts, Start at, Preview.
  - **Identity:** a field whose start "I am someone who" is fixed; the person types the rest. Stored as the full sentence or the typed part (builder's call), shown everywhere as the full sentence. Existing values (builder-check call): one that already starts with "I am someone who" (any case) keeps only the rest; any other value is kept word for word and shown as it was, and the author can tidy it on the next edit. Nothing is deleted.
  - **Reminder:** the switch reads **No / Yes** (No first), and the reminder fields appear under it as today.
- Placeholders with examples on text inputs ("e.g. Reading, Drinking", "e.g. To sleep better", "e.g. pages, sessions").
- Required marks and errors in the soft red (5.2).
- **Start at slider:** bigger (taller track, larger thumb), with the value in a bubble on the handle ("30% · 9 pages") instead of a label beside it.
- **Icon picker:** one row of the most likely icons (suggested from the name as it is typed, e.g. "Read" → book first; a sensible default row before a name exists) and a "More" control that expands the full grid of the curated set (about 40 icons). Line icons in the navbar's style.
- Scroll bar hidden. The keyboard handling from phase 1.5 fixes stays.
- Edit mode keeps the read-only fields (lock and caption) and the Archive / Delete actions; Delete opens the custom popup.

### 5.7 Completed

- Segmented tabs **Completed / Archived**, each with its list; empty tab shows an illustration and a line of copy.
- Cards keep today's content (why in italics, journey line, Restart / Restore), with the new icon.

## 6. Order of work and checkpoints

1. Shared pieces: data (icon + unit, migration and conversion), ripple, tabs, dialog, soft red token, icon set and picker, illustrations, spacing tokens.
2. Navbar and Home. Device check.
3. Detail. Device check.
4. Form. Device check.
5. Completed and the remaining small items. Device check.

The device checklist gets a section for this round, with How notes like phase 1's.

## 7. Left to the builder

- Exact lucide icons in the curated set, the emoji-to-icon table, and the suggestion rule for the "most likely" row.
- Migration mechanics for the icon and unit columns (generated, plus a custom backfill if needed), and whether the old `emoji` column is kept unused or removed.
- Exact soft red values (must pass the contrast check in both themes) and any new spacing tokens.
- Illustration drawings.
- Component structure, view-model shapes and test layout, within the project conventions.
- Copy wording not quoted above, in the existing kind voice.
