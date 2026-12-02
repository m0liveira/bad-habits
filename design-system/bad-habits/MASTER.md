# Bad Habits — Design System (Master)

> **How to use:** before building a screen, check `design-system/bad-habits/pages/<screen>.md`.
> If it exists, its rules override this file. Otherwise follow this file.
> Source spec: `docs/superpowers/specs/2026-11-26-bad-habits-design.md` (§2, §8). Where this file and the spec disagree, the spec wins.

**Direction:** Calm journal: paper tones, serif titles, muted green, system sans for small text. Light and dark themes (follow the system or a setting).
**Stack:** React Native (Expo, TypeScript). Tokens live in `tokens.json`. Components read semantic tokens through a theme hook and never use raw hex.
**Dials:** Variance 3 (centered, minimal) · Motion 3 (subtle) · Density 3 (spacious)

## Provenance

Generated with UI/UX Pro Max (`--design-system`, query "habit tracker journal calm wellness mobile", product match **Habit Tracker**), then fitted to the spec by hand. Kept from the generated output: the Lora serif for headings, a warm paper background, green for "done" and amber for streak/behind, and the accessibility and touch rules. Changed:

| Generated | Changed to | Why |
|---|---|---|
| Amber primary `#D97706`, green accent | Muted green primary; amber only means "behind pace" | Spec §8: muted green; spec §8.1: amber means behind |
| Raleway body font | System sans (Roboto / SF Pro) | Spec §8: system sans for small text; no extra font to load |
| "Avoid: muted colors, low energy" | Removed | Contradicts Calm journal. Energy comes from moments (§8.6), not saturation |
| Web rules (hover, `cursor:pointer`, GSAP scroll reveal, landing-page pattern, 375–1440px breakpoints) | Replaced with native touch, Reanimated, and safe-area rules | Mobile-only RN app |
| Light palette only | Light and dark palettes, each checked for contrast | Spec §8: system/light/dark |
| Drop shadows on cards | Hairline borders on paper; elevation on sheets and dialogs, a soft lift under the nav bar and snackbar in light only (§3) | Paper look |
| 24px standard padding | 16 / 20 / 24 scale tuned for phone screens | Generated spacing was sized for web hero layouts |

Search coverage: `--domain color`, `typography`, `style`, `ux` (touch, contrast, reduced motion, forms, progress, confirmation) and `--stack react-native` (touch, a11y, lists, animation, feedback, loading). The React Native searches for **dark mode** and **safe area** returned nothing, even after a narrower retry. Those rules come from the skill's `references/pro-rules.md`.

---

## 1. Color tokens

Semantic names only. Every pair below was checked against WCAG 2.x: text needs ≥ 4.5:1, bars/dots/ticks need ≥ 3:1.

| Token | Light | Dark | Use | Contrast (light / dark) |
|---|---|---|---|---|
| `bg` | `#F6F1E7` | `#191815` | Screen background (paper) | — |
| `surface` | `#FBF8F2` | `#23211D` | Cards, sheets, inputs | — |
| `surfaceSunken` | `#EDE6D8` | `#2D2A25` | Segmented controls, calendar day background, preview box | — |
| `surfaceRaised` | `#FBF8F2` | `#2D2A25` | Floating surfaces drawn over content (the nav bar): the same as `surface` in light, lighter than `surface` in dark so it stands out without a shadow; pair it with a 1 dp `border` outline in dark | 14.0 / 11.6 ink, 6.4 / 5.7 inkMuted, 5.8 / 6.5 primary |
| `border` | `#DDD3C1` | `#3B372F` | Hairline card/input borders, dividers | 1.4 / 1.36 on surface |
| `ink` | `#2B2722` | `#EDE7DA` | Primary text, titles | 14.0 / 13.0 on surface |
| `inkMuted` | `#625A4E` | `#ABA392` | Secondary text, labels, captions | 6.4 / 6.4 on surface |
| `primary` | `#3F6B4C` | `#8FB998` | On-pace bar fill, done state, primary buttons, links, focus ring | 5.8 / 7.3 on surface |
| `onPrimary` | `#FFFFFF` | `#14221A` | Text/icons on `primary` | 6.1 / 7.5 |
| `primarySoft` | `#DCE7DA` | `#2B3B30` | Done-button background, current-level chip, hit-day fill | primary on it 4.8 / 5.4 |
| `track` | `#E6DFD1` | `#36322B` | Empty part of progress bars | primary fill 4.6 / 5.8 |
| `behind` | `#A06C18` | `#D6A24A` | Bar fill when behind pace (non-text) | 3.4 / 5.5 on track |
| `behindText` | `#865A12` | `#E0B160` | "Behind pace" text | 5.7 / 8.1 on surface |
| `miss` | `#A0644E` | `#CB8D76` | Miss markers (hollow ring), cut-down over-limit fill. Soft clay, never alarm red. | 4.47 / 5.8 on surface |
| `danger` | `#A63A2B` | `#E37E6C` | **Only** destructive actions (Delete habit, delete log, Delete all data) | 6.1 / 5.7 on surface |
| `error` | `#A5554A` | `#E89A8C` | Required marks and field errors: the softer red; `danger` stays for destructive actions | 5.0 / 7.2 on surface |
| `scrim` | `rgba(27,24,20,0.45)` | `rgba(0,0,0,0.6)` | Behind sheets and dialogs | — |

Rules:
- State is never shown by color alone. Pace has a tick mark on the bar, and the numbers under it ("10 / 6 min", "8 left today") say where the period stands; the words never say "behind". Calendar states have distinct shapes (§5). Done shows a ✓ glyph.
- No pure `#000` / `#FFF` backgrounds. No glass effects, and no gradients except the header fade (§4).
- The dark theme is its own palette, not an inverted light one. Re-check contrast whenever a token changes (the script is in §9).
- Annual recap cards are theme-independent colour blocks (`recapColor` in `tokens.json`, not part of the light/dark palettes): one ink (`#FBF8F2`) on four card colours that cycle, each checked at 4.5 by `contrast.py`. The `shape` token is the same cream, drawn at low opacity as decoration only, so it is not checked. On the last card the top-right × becomes a replay arrow ("Watch again") and Done and Share stack full width at the bottom; on that card only the text sits between the top controls and the buttons, each with a gap, centred when it fits and scrolling when it does not, and only the left third is a tap area (a tap goes back, a vertical drag does not); the scrolling area is the space between the reserves, so text never runs under the controls.
- Every icon is a line icon from one vector set: **Lucide** (`lucide-react-native`), 1.75 stroke, 24dp. That covers structural icons (tabs, add, back, edit) and habit icons, which come from the curated set in `src/domain/icons.ts` and are drawn by `HabitIcon`. Habits have no emoji; "?" is a valid choice and the default.

## 2. Typography

| Role | Font | Size / line height (dp) | Weight | Use |
|---|---|---|---|---|
| `display` | Lora | 30 / 38 | 600 | Screen titles ("My habits"), finish screen headline |
| `title` | Lora | 22 / 30 | 600 | Detail header, sheet titles, level-up headline |
| `heading` | Lora | 18 / 26 | 500 | Card habit name, section titles in Detail |
| `why` | Lora *italic* | 17 / 26 | 400 | The habit's *why* and identity line |
| `body` | System | 16 / 24 | 400 | Body text, inputs (16 minimum, so iOS doesn't zoom) |
| `label` | System | 14 / 20 | 500 | Form labels, buttons, tab labels, entry rows |
| `overline` | System | 12 / 16 | 600, +0.8 letter spacing, uppercase | Section headers (BUILD UP, NEXT LEVEL) |
| `caption` | System | 13 / 18 | 400 | Card meta ("10 / 6 min", "8 left today"), helper text, calendar footnotes. Never below 12. |

- Load Lora with `@expo-google-fonts/lora` (400, 400 italic, 500, 600). The font files ship inside the app bundle, so there are no network calls (spec §2). Keep the splash screen up until fonts are loaded so text never flashes in another font.
- All numbers (totals, pace, counters, money) use `fontVariant: ['tabular-nums']` so digits don't shift width when values change.
- Respect OS font scaling (`allowFontScaling` on). Cap at `maxFontSizeMultiplier = 1.6` on dense card rows only, and check layouts at 1.3×.
- Serif is for titles and the *why* only. All controls, numbers, and small text use system sans.

## 3. Spacing, radius, elevation

4dp base grid.

| Token | dp | Use |
|---|---|---|
| `xs` | 4 | Icon to text gap, bar to meta gap |
| `sm` | 8 | Minimum gap between touch targets, chip padding |
| `md` | 12 | Card internal row gap |
| `lg` | 16 | Card padding, gap between cards |
| `xl` | 20 | Screen horizontal padding |
| `2xl` | 24 | Space between sections |
| `3xl` | 32 | Space above section titles in Detail, sheet top padding |
| `4xl` | 48 | Finish / empty-state vertical breathing room |

| Radius | dp | Use |
|---|---|---|
| `sm` | 8 | Inputs, buttons, segmented control items, calendar cells |
| `md` | 14 | Cards, snackbar, preview box, quick-log and New habit buttons |
| `lg` | 20 | Bottom sheets (top corners), nav bar |
| `pill` | 999 | Chips, dots, progress bars (never buttons) |

Elevation: cards are flat (`surface` plus a 1dp `border`). Bottom sheets and dialogs get elevation (Android `elevation: 8`; iOS shadow `0 8 24 rgba(0,0,0,0.12)`). The floating nav bar and the snackbar get a softer lift in light only (`useLift()`: Android `elevation: 6`; iOS shadow `0 4 12` of `ink` at 8%); in dark they have no shadow and their `border` outline does the work.

## 4. Layout and interaction rules

- **Touch targets:** 48×48dp minimum on Android, 44×44pt on iOS. Use 48 everywhere. Leave ≥ 8dp between targets. Use `hitSlop` on small icons.
- **Pressables:** use `Pressable` with visible feedback: `android_ripple` (color `primarySoft`) on Android, opacity 0.7 on iOS. No hover styles.
- **Safe areas:** use `react-native-safe-area-context` on every screen. The floating tab bar and sheet footers sit above the gesture area. Tab screens pad their lists with `useBottomSpace()` so the last card clears the floating bar; stack screens (Detail, the form) pad only for the gesture area. Screens with inputs scroll with `KeyboardAwareScrollView` so fields stay above the keyboard. Scroll bars are hidden.
- **Navigation:** a floating tab bar (`FloatingTabBar`) about a card's width, with rounded corners (`lg`, not a pill), `surfaceRaised` with a `border` outline (hairline in light, 1dp in dark), above the gesture area. Items **Today · Completed · Settings** (Lucide `house`, `award`, `settings` plus text labels); the selected item sits on a `primarySoft` rounded background. Detail and Create/Edit are stack screens with a predictable back. Create/Edit opens as a modal with Cancel and Save in the header.
- **Lists:** Home has segmented tabs **Daily / Weekly / Monthly** (`SegmentedTabs`), each with its met count ("Daily 1/3"); it opens on Daily. Inside a tab, headings **Build up / Cut down / Fixed** appear only for kinds that have habits; build-up and fixed headings show their met count ("1 / 2 done"), cut down has none. Met habits sink to the bottom of their heading. An empty tab still shows, with an `EmptyState` drawing and a line of copy. Use `React.memo` cards and a stable key.
- **Accessibility:** every interactive element gets an `accessibilityLabel` and `accessibilityRole`. A quick-log button reads like "Log 1 for Gym. 1 of 3 this week." Progress bars use `accessibilityRole="progressbar"` with `accessibilityValue`. Test with TalkBack on the Pixel (the primary device).
- **Header fade** (`ScrollFade`): content scrolling up under the top edge fades into `bg` over a short eased band (20dp). Nothing is faded at rest, touches pass through, and an empty state has no fade.
- **One-line titles** (`SlidingText`): habit names and screen, sheet and form titles stay on one line. A title that doesn't fit ends in "…" and, after a pause, slides calmly to its end and back; one that fits never moves. With reduced motion it stays at "…". Screen readers get the full text once.
- **Loading:** reads are local SQLite and near-instant. Show skeleton cards only if a load passes 300ms, and never show a blank screen.
- **Confirm destructive actions:** confirm before Delete habit with the app's own `ConfirmDialog` ("Delete this habit?", Cancel, and Delete in `danger`), never the system `Alert`. **Delete all data** (Settings, the last row of Your data, a `danger` button, off with no habits) also asks for the word "delete" and says whether a copy is saved first. Deleting a log is undoable with a 5s "Undo" snackbar instead of a dialog (less friction).
- **Feedback on success:** every log gives visual confirmation (check animation plus updated numbers) and a light haptic. Never log silently.

## 5. Components

**Habit card (Home)**: `surface`, `md` radius, `lg` padding, 1dp border.
- The whole card is one press target (one ripple, clipped to its corners); the quick-log button is its own target. Met cards sit below the open ones at 72% opacity (UI polish spec §5.4).
- Row 1: `HabitIcon` (sm tile) + name (`heading`) with the final-goal percentage under it (`caption`, `inkMuted`); quick-log button on the right (44dp rounded square, `md` radius, 48dp target via `hitSlop`, `primarySoft` background, `primary` glyph: "+" for every measure, ✓ for Yes/No). When the period is done: `primary` fill with an `onPrimary` glyph.
- On a count habit the button can be held: after 400ms a `primary` bubble (`sm` radius, `label` text in `onPrimary`) left of the button counts up from +1, and releasing logs the number shown as one entry. Sliding off or leaving the app cancels. TalkBack gets an "Add an amount for {name}" action.
- Row 2: progress bar 8dp tall, `pill`. Fill is `primary` when on pace and `behind` when behind. The pace tick is a 2×14dp mark in `ink` at 60% opacity, centered on the bar. A cut-down bar fills up toward the limit and turns `miss` once the limit is passed.
- Row 3: `caption`. Left, in `ink`: done / goal with the unit ("10 / 6 min"). Right, in `inkMuted`: what is left in the period ("8 left today").
- No *why* on home cards.

**Section header**: `overline` in `inkMuted`, with an optional count on the right ("1 / 2 done" on Home, "4 / 14 good days" for Next level). On Home the heading is a button that closes and opens its group: a chevron right after the title points down when open and right when closed (instant with reduced motion), the target is 48dp, and a closed Cut down group says how many it holds ("2 habits"). The gap between groups stays `2xl` open or closed.

**Segmented tabs** (`SegmentedTabs`): the segmented control used as tabs, on `surfaceSunken`. Home uses Daily / Weekly / Monthly; Completed uses Completed / Archived.

**Titled card** (`FormGroup`): a `Card` with an `overline` title in `inkMuted` (a header for screen readers) and its fields below. The habit form and Settings (Preferences, Reminders, Year in review, Your data, About) use it; a card's own rows carry no second title.

**Snackbar** (`Snackbar`): `surface`, 1dp `border`, `md` radius and the nav bar's lift; an `ink` message, a `primary` text action (Undo) and an `inkMuted` × to dismiss. It floats above the nav bar on tab screens and above the gesture area elsewhere. It hides after 5s, on × or on a swipe sideways or down; none of those runs the action. A screen shows one at a time: a new notice replaces the old one (and its Undo). A log that isn't allowed says so in it ("That day cannot be logged.").

**Empty state** (`EmptyState`): a simple line drawing in token colours (an open journal page for Home, a small shelf for Completed) with a line of copy, in both themes.

**Detail**, top to bottom: the header (back, `HabitIcon`, name, Edit in `heading` size like the form's Save) with the *why* and the identity sentence under it in `why` style; the open period (Today / This week / This month) with "+", what is left, the bar and that period's entries, edited and deleted in place (delete keeps the Undo snackbar); the levels; Next level; the **Total** card (hidden at zero; the whole life of the habit: all that was logged since its first day, "1,500 min" or "42 times", or for a cut-down habit what was avoided, "380 fewer cigarettes", "€900 not spent", compared with when you started); History (the calendar); the streak row ("Streak 6 days" left, "Best 12 days" right, both muted); and last a **Share this habit** card (not on archived habits). Archiving from the form asks first in a non-destructive `ConfirmDialog`. Fixed habits have no levels and keep their total or streak view.

**Level staircase (Detail)**: horizontal steps that rise left to right (they descend for cut down). Passed steps: `primarySoft`. Current step: `primary` with a dot on top. Future steps: `track`. Above it, "Started Nov 2" on the left and "Level 2 / 5" on the right. Each step is labeled with its target in `caption`, the current one emphasised. No "You are here" caption.

**Next-level meter**: the "Next level" header with "4 / 14 good days" on the right, a thin segmented bar (one segment per needed good period, filled `primary`, empty `track`), and one plain sentence: "10 more good days and you move up to 18 min. Missing one day won't reset this." A used miss, a counter reset and a level drop read in that same sentence ("Miss used, today counts. 10 more good days to 18 min."). No dots, no separate miss card, never "0 lives left".

**Calendar (Detail)**: 7 columns, cells ≥ 44dp, swipe between months, with month arrows as an accessible alternative to swiping.

| Day state | Visual |
|---|---|
| Hit | `primarySoft` filled cell, `primary` dot |
| Miss | Hollow `miss` ring (no ✕, no red) |
| Level-up | Hit cell plus a small Lucide `chevrons-up` |
| Warm-up / archived / before creation | `inkMuted` number only, 50% opacity |
| Today | 2dp `ink` outline |
| Future | Not tappable, 40% opacity |
| Has logs (weekly/monthly habits) | Small `ink` dot; the week row or month result shows at the row end |
| Done (weekly/monthly yes/no habits) | `primary` ✓ (Lucide `check`) on the day it was marked, instead of the dot |

Tapping a day opens a bottom sheet with that day's entries (edit, delete, add for backfill).

**Create/Edit form**: four grouped cards: **About** (Icon, Name (required), then Why), **Goal** (Kind, Measure, **Unit (many)** then **Unit (one)** for count habits (both required; the singular fills in from the plural until it is edited), the period, the kind's amounts, Start at, Preview), **Identity** (a fixed "I am someone who" start; the person types the rest) and **Reminder** (a No / Yes switch). The icon picker closes to one line: "?" is always the first tile (a valid choice and the default, so there is no missing-icon error), then icons suggested from the name, ending in More for the full curated set; open, the same button closes it from after the last icon. Tiles are at least 48dp and grow to fill every line. A habit saved before icons and units existed opens with "?" and, if it counts, empty unit fields; Save asks for the missing units before it saves. Every field has a visible label above it, never placeholder-only; text inputs carry example placeholders, "e.g. …" ("e.g. pages" and "e.g. page" for the units). Kind/measure/period use segmented controls. On edit they're shown read-only (`surfaceSunken` background, Lucide `lock` glyph, and the caption "To change this, create a new habit."), not greyed-out controls that look broken. **Restart habit** is the same form opened from a finished habit, with the goal it ended with: the name is locked in the same way (`ReadOnlyValue`) as kind/measure/period, but its caption is "You can rename it later in Edit."; everything else can change, and Save returns to Today. Validate on blur and show errors directly under the field, in kind words. Required marks and field errors use the `error` token, never `danger`. The **Preview** box (`surfaceSunken`, `md` radius) updates live. The implementation-intention sentence appears in the `why` style.

**Bottom sheets** (day entries, amount entry, level-up): `lg` top radius, a drag handle, and the primary action in the thumb zone.

**Finish**, top to bottom: the title, the journey line, the *why*, the staircase (not on fixed habits; centred in the space between the words and the choices) and the choices, which sit at the bottom of the screen (clear of the system bar); on a page longer than the screen they come after everything else and it scrolls.

**Completed**: segmented tabs **Completed / Archived**, each with its list and an `EmptyState` (the shelf) when empty. Cards are grouped under year headings (`GroupHeader`, newest year first, with the habit count; a closed year is remembered per tab). A card keeps the `HabitIcon`, the *why* in italics, the journey line, and Restart or Restore; the whole card is one press target (ripple over all of it) that opens the habit, with the button laid over its first row as a separate target.

**Onboarding** (`src/features/onboarding/`): four pages on `bg`, one window wide, paged sideways (swipe or Next). **Skip** (`label`, `primary`, 48dp target) top right on every page. Each page: a 120dp-tall drawing above its words, centred: the sprout as the native splash shows it (`Logo`, `clip="circle"`); Detail's staircase (four steps, the third current); a week of calendar cells with one hollow `miss` ring among `primarySoft` hits, the day after the miss (the comeback) a `primary` cell with an `onPrimary` check; a `surface` card with a `primary` quote mark over two bars (the *why* and identity lines). Under it the title (`title`) and body (`body`, `inkMuted`). The drawings are token-only and decorative, and animate as §6 says. At the bottom, outside the pages: the dots (`sm` circles in `border`, one per `2xl` slot, and over the current one a `primary` dot `xl` long, so colour is not the only sign) and Next; the last page has **Add your first habit** (primary) and **Not now** (secondary), or **Done** alone when replayed from Settings with habits. Large text scrolls inside the page; the buttons stay put. Each page is one TalkBack stop (title, body and "Page 1 of 4"); the picture and the dots are hidden, and a page change announces "Page 2 of 4". Replayed from Settings (About → **How Bad Habits works**) it is a full-screen modal.

## 6. Motion and haptics

Library: `react-native-reanimated`. Haptics: `expo-haptics`.

| Moment | Motion | Duration | Haptic |
|---|---|---|---|
| Quick log | Button scales 0.92 → 1 (spring). Its background fades `primarySoft` → `primary` (220ms, `easing.out`); on Yes/No the ✓ redraws its stroke (200ms from 40ms). Undone fades back in 150ms with the ✓ kept. Nothing on first render. Bar fill animates to its new width with `transform: scaleX` | 180–240ms | `impactAsync(Light)` |
| Undo / delete log | Reverse fill | 150ms | none |
| Notice (snackbar) | Enters with opacity 0 → 1 and `translateY` 16 → 0 (220ms, `easing.out`); a timeout or the close button leaves with opacity → 0 and `translateY` → 8 (150ms), then hides. Undo runs at once and the notice leaves without an exit; the swipe fly-out is unchanged. Reduced motion: fades over 120ms, no movement | 220ms enter / 150ms exit | none |
| Segmented selection (`SlidingPill`) | The selection fill (`surface`, 1px `border`, `radius.sm`) slides behind the labels to the chosen segment (`translateX` and the pill's own width, 180ms, `easing.out`). Placed, not slid, on first render and when the segments resize. Reduced motion: it jumps | 180ms | none |
| Level up | Sheet slides up, new step on the staircase fills | 300ms enter / 200ms exit | `notificationAsync(Success)` |
| Finish | Fade-in of journey summary, staircase fills step by step (stagger 60ms); when the fill ends the reached step pops once (grows upward, `scaleY` from its base 1 → 1.06 → 1, spring damping 14 / stiffness 220). Reduced motion: no pop | ≤ 900ms fill, then the pop | `notificationAsync(Success)` with the pop (on opening under reduced motion, and for a fixed habit, which has no staircase) |
| Screen transitions | Platform default stack transitions | — | — |
| Splash (cold start only, `SplashOverlay`) | Starts on the native splash's picture (in the app's Theme on Android 12+, where `setAppNightMode` passes it to the system splash; the phone's light/dark below that, in Expo Go and on iOS; the overlay reads `useColorScheme()`, which reports the same; 192dp circle, centred on the window) and holds while the native splash fades above it; then the circle opens (a `bg` ring's radius in the SVG) until the ground runs across the screen, the sprout grows from its foot (scale 1.05 × 1.12, drawn at the grown size so it stays sharp), one blink, and the overlay fades into the app in its own theme. A tap skips; touches pass through while it fades. None after a notification tap or a link. Reduced motion, or a startup error screen under it: 500ms hold, then the crossfade | 300ms hold (the native splash fades over the first 200ms), 600ms open, ≈1.2s to the 300ms fade | none |
| Onboarding page change | Next scrolls the pager to the next page (platform smooth scroll); a swipe pages natively. Reduced motion: Next jumps with no scroll animation | platform | none |
| Onboarding page entrance (`onboarding/entrance.tsx`, `ONBOARDING_MOTION`) | Each time a page becomes the current one (Next, Back or the end of a swipe, so again on returning) its drawing plays once, transforms and opacity only: Hello, the sprout grows from its foot under the ground (scale 0.02 → 1), then blinks as on the splash (`SPROUT_BLINK`); Levels, the steps rise out of their baseline one by one, the current (third) step last; Misses, the days fill in left to right, the miss appears as a hollow `miss` ring, and the comeback (the day after it, a `primary` cell with an `onPrimary` check) pops in last with a small overshoot; Why, the reason line, then the identity line, slide in. The title and body fade and rise `sm` into place from 300ms. The longer `primary` dot slides to the new page and stretches on the way (`scaleX` up to 1.5 mid-way). A page that is not current waits at its starting picture (empty), never half drawn: a neighbour seen mid-swipe plays on arrival; a page left with Next or Back runs on to its end (150ms, so it is never frozen half drawn), keeps its finished picture for 400ms while the pager slides it away, then goes back to its start; a page left by a swipe is already off screen and goes back to its start at once. Reduced motion: every page is drawn finished, the dot jumps, nothing animates | art 0.65–0.86s (Hello 800ms, Levels 720ms, Misses 860ms, Why 750ms); words 350ms from 300ms; dot 250ms | none |

`easing.out` (`cubic-bezier(0.23, 1, 0.32, 1)`) is the curve for UI motion.

- Exits are faster than enters. Animate `transform` and `opacity` only, never layout width or height (the selection pill's own width excepted).
- **Reduced motion:** with `useReducedMotion()` (Reanimated) or `AccessibilityInfo.isReduceMotionEnabled`, replace all of the above with a 120ms opacity crossfade and jump to the final state. Haptics stay.
- No looping, idle, or attention-seeking animation, except a title too long for its line (§4). No confetti storms; at most one restrained burst on Finish (the reached step's pop), and none under reduced motion.

## 7. Voice and copy

Kind, specific, and quiet. The *why* appears at the moments people are most likely to give up (spec §8.6).

| Situation | Do | Don't |
|---|---|---|
| After a miss | "Miss used, today counts. 10 more good days to 18 min." | "You broke your streak!" / "Don't give up!!" |
| Cut-down slip | "Logged. Still well under last month. *Why: I want clear mornings.*" | "Oops, over the limit ❌" |
| Two misses (counter reset) | "Fresh start on this level. One good day gets you going." | "Progress lost." |
| Level drop | "Stepping back to 12 min for now. Small steps still count." | "Demoted." |
| Evening check | "2 habits left today." | "You haven't done your habits yet!" |
| Read-only field | "To change this, create a new habit." | "Not allowed." |

- No exclamation marks except in celebrations. No guilt, no comparisons with other people.
- All strings go through i18n keys (spec §3). Leave room for Portuguese, which runs about 30% longer, so labels can't depend on fixed widths.

## 7a. Logo

**The drawing:** a forest-green sprout whose two leaves are cheeky horns, with two small paper-coloured eyes, growing out of uneven clay ground that runs edge to edge across the bottom, on paper. The stem starts inside the ground and the ground is drawn over it, so no stem end shows. No text, no outline, flat fills only.

**Colours** (token names, resolved per theme): background `bg`, sprout `primary`, eyes `bg`, ground `miss`. In dark: `#191815`, `#8FB998`, `#191815`, `#CB8D76`. The themed (monochrome) icon is one silhouette, sprout and ground together, with the eyes cut out.

**Grid and safe zone:** the 108-unit Android adaptive icon grid, every edge on a whole unit. Launchers show the central 72 units; the leaves and eyes stay inside the central 66 (a circle of radius 33 around the centre), so no launcher mask cuts them. The ground may bleed to the edges; its top stays inside the 66.

**Files:** the master is `design-system/bad-habits/logo/logo.json` (see its README). `npm run brand:icons` (in `bad-habits/`) renders the SVGs next to it and the app's icon, adaptive icon layers, monochrome icon, splash images and favicon into `bad-habits/assets/`. In the app, `Logo` (`src/features/brand/`) draws it from the same file with `useTheme()` colours: whole (`clip="none"`) or as the native splash shows it (`clip="circle"`: the round launcher window, units 18 to 90, cut to a circle).

**Where it's used:** the launcher icon (adaptive, themed and legacy), the iOS icon, the native splash (a circle of 192dp, `imageWidth` in `app.json`, on `bg`, light and dark images), the animated splash and onboarding.

**Splash theme:** the native splash shows before any JavaScript, so it draws in the night mode Android knows for the app. On Android 12+ the app tells Android its Theme setting (`modules/app-night-mode`, `setApplicationNightMode`): System follows the phone, Light and Dark fix it, and a new choice reaches the splash from the next cold start. Below Android 12, in Expo Go and on iOS the splash follows the phone, and the overlay then fades into the app's Theme if it differs.

## 8. Anti-patterns (do NOT use)

- ❌ Red or alarm styling for misses or slips (`danger` is for Delete only; `error` is for required marks and field errors).
- ❌ Showing the *why* on home cards (clutter, spec §8.1).
- ❌ Color-only state: pace, hit/miss, and done always have a shape or text too.
- ❌ Emoji as icons, structural or for habits. Habits use line icons from the curated set.
- ❌ Raw hex or ad-hoc font sizes in components. Use tokens.
- ❌ Placeholder-only inputs, or errors shown only at the top of the form.
- ❌ Greyed-out controls with no explanation for read-only fields.
- ❌ Touch targets under 48dp, or packed buttons with less than 8dp between them.
- ❌ Text under 12dp, or gray-on-gray contrast below 4.5:1 in either theme.
- ❌ Pure black or white surfaces, gradients (except the header fade), glassmorphism, heavy drop shadows.
- ❌ Points, badges, leaderboards, streak-freeze shops, or loss-aversion language (spec §2).
- ❌ Notification spam: one reminder per habit, plus at most one evening check.
- ❌ Animating layout properties, looping animations (except long titles), or ignoring reduced motion.
- ❌ Content under the notch, status bar, or gesture bar.
- ❌ Proportional digits in changing numbers (layout jitter).

## 9. Pre-delivery checklist (per screen)

- [ ] Only semantic tokens are used; the screen is checked in **both** light and dark.
- [ ] Text ≥ 4.5:1 and bars/dots/rings ≥ 3:1 in both themes (`python design-system/bad-habits/contrast.py` after any token change).
- [ ] Every target ≥ 48dp with ≥ 8dp spacing; tested by thumb on the Pixel.
- [ ] Safe areas respected (top, tab bar, sheet footers).
- [ ] `accessibilityLabel`/`Role`/`Value` on all interactive elements and progress bars; TalkBack pass done.
- [ ] Reduced motion tested: final states appear and nothing animates beyond the crossfade.
- [ ] Font scale 1.3× doesn't clip or overlap.
- [ ] Copy follows §7; no shaming words; all strings go through i18n.
- [ ] Lucide icons only, one stroke width.
