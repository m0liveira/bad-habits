# Annual Recap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Wrapped-style year in review: a story of animated colour-block cards built from history, opened once at year end, re-watchable from Settings, each card shareable as an image.

**Architecture:** A pure `src/domain/recap.ts` turns habits, logs, decisions and their `evaluate()` states into a `Recap` for a year (Task 1). A pure card model turns a `Recap` into ordered card view-models with copy (Task 3). The story screen plays them with Reanimated (Task 4), view-shot captures a share version (Task 5), and Settings plus a startup hook open it (Task 6). Nothing derived is stored; the only new setting is the per-year auto-shown flag.

**Tech Stack:** Expo SDK 58, React Native, TypeScript strict, Expo Router, Zustand, Reanimated 4, react-native-svg, react-native-view-shot (new), expo-sharing, i18next, Jest + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-11-30-annual-recap-design.md`. App paths are relative to `bad-habits/`; run npm commands there. `design-system/` and `docs/` are at the repo root.

## Global Constraints

- `CLAUDE.md` rules: `src/domain/` stays pure (no React/RN/Expo/Drizzle imports); state only from `evaluate()`; every string in `src/i18n/en.ts`; colours via tokens (no raw hex in components); writes only through `Repository`; `ConfirmDialog`, never `Alert`.
- Dates are local `YYYY-MM-DD`; date math with `src/domain/engine/periods.ts` helpers, never millisecond arithmetic.
- **Shared rules (spec §5.2), verbatim intent:** a *day shown up* is a day with ≥1 log on a **build-up or fixed** habit; cut-down habits never count as showing up; *entries* = log rows on build-up/fixed habits; a period belongs to the year its **last day** falls in; `in_progress` periods are left out; streaks use `stepStreak` from `initialStreak` over the year's periods, and the best streak counts only **build-up and fixed** habits; a *comeback* is a `miss` then the next `good` of the same habit with `skipped`/`warmup` ignored between (build-up and fixed only); a *completed habit* has a `completed` decision with `at` in the year; *growth* = number of `level_up` events in the year's periods (build-up and cut-down), revision edits are not growth.
- A year has a recap when it has **≥ 14 days shown up**. The current year's recap exists only from **Dec 26**; until Dec 31 it covers up to today.
- First year: when the earliest habit `createdOn` falls in the year, the recap reads "since <Mon D>".
- Top 3: most days shown up; ties → more entries → lower `sortOrder`.
- Cards with a zero/missing stat are skipped. Cut-down logged amounts never appear on any card.
- Auto-open window **Dec 26 – Jan 31**, once per year, key `recap.autoShown.<year>`; this key is **not** in backups (`isIncludedSettingKey` returns false for it).
- Auto-advance (~6 s) is off when TalkBack (screen reader) or reduced motion is on; then visible Next/Back buttons appear and nothing moves on a timer. Under reduced motion every animation shows its final state.
- Share image: 1080×1920 PNG, colour-block look regardless of app theme, no progress bars/buttons, footer "Bad Habits · <year>".
- Card colours are theme-independent tokens; light text on each must reach **4.5:1** in `contrast.py` (CI).
- `npx expo install` for Expo packages; the new native module needs a new EAS dev build.
- RNTL v14: `render`/`fireEvent` are async; `await` them.
- Every task ends green: `npm run typecheck && npm run lint && npm run format:check && npm test`; revert any Expo rewrite of `tsconfig.json` (`git checkout -- tsconfig.json`) before committing.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A share link opened while the app is closed in the window must win over the auto-open** (the shared habit form shows; the recap waits for the next launch and is not marked shown). Task 6: `does not auto-open over a share link`.
2. **The recap must not change when today moves within a past year's data** — a past year's numbers must be the same on Jan 5 and Jul 1 (no dependence on today beyond `through`). Task 1: `a past year is stable whatever today is`.
3. **Habits created after the year** (or with no logs that year) must not appear, crash, or count; a recap year before any habit is never listed. Task 1: `ignores habits created after the year`.
4. **Money and minutes totals on the top-3 cards** format like the rest of the app (cents → "€320", minutes → hours when large via existing `formatAmountUnit`), and a check habit shows days, not "1+1+1". Task 3: `formats each measure on top cards`.
5. **Closing the story mid-way during the auto-open still marks the year shown** (it never reappears on the next launch). Task 6: `marks shown when opened, not when finished`.

---

### Task 1: Recap stats (pure)

**Files:**
- Create: `src/domain/recap.ts`, `src/domain/__tests__/recap.test.ts`
- Modify: `src/domain/index.ts` if the domain has a barrel (else none)

**Interfaces:**
- Produces:
```ts
export interface RecapHabitInput { habit: Habit; logs: LogEntry[]; decisions: Decision[]; state: HabitState }
export interface RecapTopHabit { habitId: string; name: string; icon: string; measure: Measure; unit: string | null; daysShownUp: number; entries: number; total: number }
export interface Recap {
  year: number;
  since: ISODate | null;          // earliest createdOn when it falls in `year`, else null
  through: ISODate;               // min(Dec 31, today)
  daysShownUp: number;
  entries: number;
  top: RecapTopHabit[];           // 0–3, ordered
  bestStreak: { habitId: string; name: string; length: number; period: Period } | null;
  comebacks: number;
  levelUps: number;               // all kinds
  completed: number;
  withinLimit: { days: number; names: string[] } | null;   // cut-down habits; null when none
  growth: { habitId: string; name: string; kind: Kind; measure: Measure; unit: string | null; period: Period; levels: number; from: number; to: number } | null;
  strongestMonth: { month: number; days: number } | null;  // month 1–12
  previous: { daysShownUp: number; entries: number; levelUps: number } | null;
}
export const RECAP_MIN_DAYS = 14;
export const RECAP_OPENS = { month: 12, day: 26 };
export function buildRecap(habits: RecapHabitInput[], year: number, today: ISODate): Recap | null;
export function recapYears(habits: RecapHabitInput[], today: ISODate): number[]; // newest first
```
- `buildRecap` returns null when the year is after today's year, when it is today's year and today < Dec 26, or when `daysShownUp < RECAP_MIN_DAYS`. `previous` = `buildRecap(habits, year - 1, today)` numbers, or null.
- `total` sums log `value` in the year (minutes/cents/count); for `measure === 'check'` it equals `daysShownUp`.
- `withinLimit.days` = distinct days covered by `good` periods (that belong to the year, clipped to Jan 1–`through`) of cut-down habits; `names` by `sortOrder`.
- `growth`: highest `levels` (>0) among build-up and cut-down; ties → larger `|to-from|/from`, then `sortOrder`. `from` = `target` of the habit's first year period, `to` = `target` of its last closed year period.
- `strongestMonth`: most days shown up; ties → earlier month.
- `bestStreak`: the largest `best` after running `stepStreak` over each build-up or fixed habit's year periods (never cut-down); ties → `sortOrder`; null when 0.

- [ ] **Step 1: Write the failing tests** (use `test/factories.ts` to build habits, logs and decisions, and real `evaluate()` for `state`):

```ts
it('counts days shown up only on build-up and fixed habits', /* read 20 days + cut-down coffee every day → daysShownUp 20 */);
it('returns null under 14 days shown up', /* 13 days → null; 14 → Recap */);
it('is not available for the current year before Dec 26', /* today 2026-12-25 → null; 2026-12-26 → Recap with through '2026-12-26' */);
it('reads since the first habit in its first year', /* earliest createdOn 2026-11-26 → since '2026-11-26'; 2027 recap → since null */);
it('ranks the top 3 by days, then entries, then sort order', /* 4 habits, tie on days → expected ids order, length 3 */);
it('never lists a cut-down habit in the top 3 or entries', );
it('totals check habits as days done', /* check habit 15 days → total 15 */);
it('puts a week crossing New Year in the year it ends', /* weekly habit, week 2026-12-28..2027-01-03 good → counts in 2027 streak, not 2026 */);
it('leaves out the period still in progress', /* today 2026-12-27, daily habit logged today → today's period not in streak/comebacks/levelUps */);
it('pauses the best streak on one miss like Detail', /* good×5, miss, good×3 → length 8 */);
it('counts a comeback across a skipped period', /* miss, skipped, good → comebacks 1 */);
it('counts completed decisions in the year', /* completed at 2026-12-01 → 1; at 2027-01-02 → 0 for 2026 */);
it('picks the habit that climbed the most levels as growth', /* build-up 3 level-ups vs cut-down 1 → build-up, from/to its targets */);
it('has no growth card without level-ups', /* growth null */);
it('gives cut-down habits the within-limit days', /* daily cut-down good 280 days → withinLimit.days 280, names ['Coffee'] */);
it('picks the strongest month, earlier on a tie', );
it('compares with the previous year only when it has a recap', /* 2025 with 30 days → previous set; 2025 with 5 days → null */);
it('a past year is stable whatever today is', /* buildRecap(h, 2026, '2027-01-05') toEqual buildRecap(h, 2026, '2027-07-01') */);
it('ignores habits created after the year', /* habit created 2027-03-01 → no effect on 2026 */);
it('lists recap years newest first', /* recapYears → [2027, 2026] when both qualify; 2025 with no habits absent */);
```

- [ ] **Step 2: Run `npx jest src/domain/__tests__/recap.test.ts`** — Expected: FAIL (module not found).
- [ ] **Step 3: Implement `src/domain/recap.ts`** using `PeriodSummary` from each `state.periods` (filter by `range.end` year and `result !== 'in_progress'`), `stepStreak`/`initialStreak`, and `parseISO`. Keep one helper per shared rule (e.g. `showsUp(kind)`, `periodsInYear(state, year, through)`), so every stat uses the same rules.
- [ ] **Step 4: Run the test file, then the timezone runs** `npx cross-env TZ=Europe/Lisbon npx jest src/domain` and `TZ=America/Sao_Paulo` — Expected: PASS.
- [ ] **Step 5: Full checks, then commit** `feat: annual recap stats`.

---

### Task 2: Recap colour tokens

**Files:**
- Modify: `../design-system/bad-habits/tokens.json` (new top-level group `recapColor`, not inside `color`, because `contrast.py` loops over `color`'s modes), `../design-system/bad-habits/contrast.py` (check `recapColor.ink` on each `recapColor.cards.*` at 4.5), `src/theme/tokens.ts` (export `recapColors`), `../design-system/bad-habits/MASTER.md` (one paragraph: recap cards are theme-independent colour blocks)
- Test: `src/theme/__tests__/tokens.test.ts`

**Interfaces:**
- Produces: `export const recapColors: { ink: string; shape: string; cards: string[] }` in `src/theme/tokens.ts`, `cards` in a fixed cycle order.
- Values (checked ≥ 4.5 with ink `#FBF8F2`): `cards` = `#3F6B4C` (green, 5.79), `#865A12` (amber, 5.68), `#8A4A36` (clay, 6.36), `#2F5D4A` (forest, 7.11); `shape` = `#FBF8F2` (drawn at low opacity, decorative, not checked).

- [ ] **Step 1: Failing test** `it('exposes four recap card colours and their ink', () => { expect(recapColors.cards).toHaveLength(4); expect(recapColors.ink).toBe('#FBF8F2'); })`.
- [ ] **Step 2: Run `npx jest src/theme`** — Expected: FAIL.
- [ ] **Step 3: Add the tokens, the export, the contrast check and the MASTER note.**
- [ ] **Step 4: Run `python ../design-system/bad-habits/contrast.py`** (from the app dir) — Expected: exit 0, a `-- recap` block with four OK lines. Then full checks.
- [ ] **Step 5: Commit** `feat: recap colour tokens`.

---

### Task 3: Card model and copy

**Files:**
- Create: `src/features/recap/recapModel.ts`, `src/features/recap/__tests__/recapModel.test.ts`
- Modify: `src/i18n/en.ts` (new `recap.*` namespace)

**Interfaces:**
- Consumes: Task 1 `Recap`; `formatAmountUnit(value, measure, currency, unit, t)` and existing date formatting in `src/lib/format.ts`; Task 2 `recapColors`.
- Produces:
```ts
export type RecapCardKind = 'intro' | 'days' | 'top' | 'streak' | 'comebacks' | 'levels' | 'limit' | 'growth' | 'month' | 'compare' | 'summary';
export interface RecapCard {
  key: string;            // stable, e.g. 'top-<habitId>'
  kind: RecapCardKind;
  color: string;          // from recapColors.cards, cycling in order
  overline: string;       // small label, e.g. 'Since Nov 26' / 'Your top habit'
  big: string | null;     // the counted number as text ('31'), null when the card has none
  bigValue: number | null;// the number to count up to (for animation)
  line: string;           // the sentence under it
  icon?: string;          // habit icon key on top/growth cards
  ladder?: { from: number; to: number; levels: number }; // growth staircase
  compare?: { label: string; last: string; now: string }[];
  a11y: string;           // full sentence for TalkBack
}
export function recapCards(r: Recap, t: TFunction, currency: AppSettings['currency']): RecapCard[];
```
- Order is spec §5.3 (intro, days, top×n, streak, comebacks, levels, limit, growth, month, compare, summary); a card whose stat is 0/null is omitted; `levels` shows when either level-ups or completed is > 0, with only the non-zero half. Example copy (keep the voice; exact text lives in `en.ts`): intro "Your 2026 in habits" / "Your 2026 in habits, since Nov 26"; days "days you showed up for at least one habit."; comebacks "You came back {{n}} times after a missed day. That's the habit too."; limit "You stayed within your limit on {{n}} days: {{names}}."; month "{{month}} was your strongest month: {{n}} days."; compare kind lines "More days than last year." / "A steadier rhythm comes and goes. You kept going."; footer "Bad Habits · {{year}}". Plurals via i18next `_one`/`_other`.

- [ ] **Step 1: Failing tests**
```ts
it('orders cards as in the spec and skips empty ones', /* recap with no growth/limit/previous → kinds ['intro','days','top','top','streak','comebacks','levels','month','summary'] */);
it('formats each measure on top cards', /* minutes 2880 → line contains '48 h' or the app's minutes format; money 32000 cents EUR → '€320'; count pages 2140 → '2,140 pages'; check 15 → '15 days' */);
it('names the first year with since', /* since '2026-11-26' → intro overline 'Since Nov 26' */);
it('never shows a miss count', /* every line/a11y lacks /miss/i */);
it('shows only the non-zero half of levels and completions', );
it('cycles card colours so neighbours differ', /* cards[i].color !== cards[i+1].color */);
it('gives every card a full TalkBack sentence', /* a11y non-empty and includes big when big is set */);
```
- [ ] **Step 2: Run `npx jest src/features/recap`** — Expected: FAIL.
- [ ] **Step 3: Implement**; add `recap.*` keys; run `src/i18n/__tests__/en.test.ts` if it checks key shape.
- [ ] **Step 4: Full checks** — Expected: green.
- [ ] **Step 5: Commit** `feat: recap cards and copy`.

---

### Task 4: The story screen

**Files:**
- Create: `app/recap/[year].tsx` (thin route), `src/features/recap/RecapStory.tsx`, `src/features/recap/RecapCardView.tsx` (one card: colour block, drifting SVG shapes, count-up number, growth staircase, compare rows), `src/features/recap/useRecap.ts` (selects `RecapHabitInput[]` from the store via `selectHabitState` and calls `buildRecap`, memoized on bundles + today), `src/ui/useScreenReader.ts` (`AccessibilityInfo.isScreenReaderEnabled()` + `screenReaderChanged` listener → boolean), tests in `src/features/recap/__tests__/RecapStory.test.tsx`, `src/ui/__tests__/useScreenReader.test.tsx`
- Modify: `src/shell/AppStack.tsx` (`<Stack.Screen name="recap/[year]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />`)

**Interfaces:**
- Consumes: Task 1 `buildRecap`, Task 3 `recapCards`, `useMotion()` from `src/ui/motion.ts`.
- Produces: `RecapStory({ year: number; onClose(): void })`; route param `year`; `useRecap(year): Recap | null`; `useScreenReader(): boolean`; `ADVANCE_MS = 6000` exported from `RecapStory.tsx`. A card's share button calls a `onShare(card: RecapCard)` prop (wired to a no-op in this task; Task 5 fills it).
- Behaviour: progress bars (one per card, current filling over `ADVANCE_MS` when auto-advancing); right 2/3 tap → next, left 1/3 → back; long press pauses, release resumes; close button (labelled) → `onClose`; last card shows "Watch again" (to card 0) and "Done" (`onClose`). Auto-advance runs only when `!motion.reduced && !screenReader`; otherwise visible Next/Back buttons. An unknown or unavailable year → route shows the kind message `recap.unavailable` and a Done button.

- [ ] **Step 1: Failing tests** (fake timers; mock `useReducedMotion` as the motion tests do; mock `AccessibilityInfo`):
```tsx
it('advances to the next card after the timer', /* advanceTimersByTime(ADVANCE_MS) → second card's a11y label shown */);
it('goes back with a tap on the left and forward on the right', );
it('pauses while held', /* longPress in, advance 2×ADVANCE_MS → still first card */);
it('never advances on a timer with TalkBack on, and shows Next/Back', );
it('never advances on a timer with reduced motion on', );
it('offers watch again and done on the last card', );
it('shows a kind message for a year without a recap', );
it('reports the screen reader state and its changes', /* useScreenReader */);
```
- [ ] **Step 2: Run `npx jest src/features/recap src/ui`** — Expected: FAIL.
- [ ] **Step 3: Implement.** Animations: card enters with a short slide+fade, the number counts up (Reanimated shared value → text via `useAnimatedProps`/derived JS state), staircase bars grow, two SVG shapes drift slowly; with `motion.reduced` render final values with no animation. Text uses the app's `Text` with `recapColors.ink`; the big number uses the `display` variant scaled up (a token-based size, not an ad-hoc literal: add `size.recapNumber` to `tokens.json` if needed).
- [ ] **Step 4: Full checks** — Expected: green.
- [ ] **Step 5: Commit** `feat: recap story screen`.

---

### Task 5: Share a card as an image

**Files:**
- Run: `npx expo install react-native-view-shot`
- Create: `src/features/recap/shareCard.ts`, `src/features/recap/ShareCardFrame.tsx` (the 1080×1920 share version: same `RecapCardView` with `variant="share"` hiding bars/buttons and showing the footer), tests `src/features/recap/__tests__/shareCard.test.ts`
- Modify: `src/features/recap/RecapStory.tsx` (render the frame off-screen for the card being shared, wire `onShare`), `jest.setup.ts` (mock `react-native-view-shot`: `captureRef` resolves `'file:///cache/recap.png'`), `src/i18n/en.ts` (`recap.share`, `recap.shareFailed`)

**Interfaces:**
- Produces: `shareCardImage(ref: RefObject<View | null>, deps?: { capture: typeof captureRef; share: typeof Sharing.shareAsync }): Promise<void>` — captures `{ format: 'png', width: 1080, height: 1920, result: 'tmpfile' }` and calls `share(uri, { mimeType: 'image/png', dialogTitle })`. Errors surface as the existing `Snackbar` with `recap.shareFailed`; the story is paused while sharing.

- [ ] **Step 1: Failing tests**
```ts
it('captures a 1080x1920 png and opens the share sheet', /* capture called with {format:'png',width:1080,height:1920,result:'tmpfile'}; share called with the uri and mimeType 'image/png' */);
it('shows a kind message when sharing fails', /* RecapStory: capture rejects → 'recap.shareFailed' text visible */);
it('pauses the story while sharing', );
it('renders the share version without progress bars or buttons, with the footer', /* ShareCardFrame: no 'Share' label, has 'Bad Habits · 2026' */);
```
- [ ] **Step 2: Run `npx jest src/features/recap`** — Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the frame mounted off-screen (`position: 'absolute', left: -10000`, `collapsable={false}`) only while a share is in progress.
- [ ] **Step 4: Full checks and `npx expo export --platform android`** (revert any `tsconfig.json` rewrite) — Expected: green, bundle compiles.
- [ ] **Step 5: Commit** `feat: share recap cards as images`.

---

### Task 6: Finding it: Settings, auto-open, dev seed, docs

**Files:**
- Create: `src/features/recap/autoOpen.ts` (pure window + key), `src/features/recap/useRecapAutoOpen.ts`, `src/features/settings/YearInReviewSection.tsx`, `src/dev/seedRecap.ts`, `docs/verification/feat-annual-recap.md` (repo root), tests `src/features/recap/__tests__/autoOpen.test.ts`, `src/features/settings/__tests__/YearInReviewSection.test.tsx`
- Modify: `src/features/settings/SettingsScreen.tsx` (section above Backup), the shell component that mounts after startup (alongside `NotificationsBridge` in `src/shell/`; mount `useRecapAutoOpen`), `app/dev/gallery.tsx` (a "Seed a past year" button), `src/backup/__tests__/backupFile.test.ts`, `docs/verification/README.md` (index row `feat/annual-recap` → `feat-annual-recap.md`), `CLAUDE.md` (add `recap` to the features list and one line on `src/domain/recap.ts`), `src/i18n/en.ts`

**Interfaces:**
- Consumes: Task 1 `recapYears`, `buildRecap`, `RECAP_OPENS`; Task 4 route `/recap/[year]`.
- Produces: `export const autoShownKey = (year: number) => \`recap.autoShown.${year}\``; `export function autoOpenYear(today: ISODate): number | null` → the current year for Dec 26–31, the previous year for Jan 1–31, else null. `useRecapAutoOpen(store, repo)`: after startup, if `autoOpenYear(today)` is set, the key is unset, `buildRecap` is non-null **and the app was not opened by a link** (`Linking.getInitialURL()` resolves null), sets the key **then** `router.push('/recap/<year>')`. `YearInReviewSection` lists `recapYears` (newest first) as rows "Your 2026" → push the route; renders nothing when the list is empty. `seedRecap(store)` (dev only) writes a build-up reading habit created Jan 1 of last year with ~200 logged days across last year and ~40 in this year plus a cut-down coffee habit, then `init()`.

- [ ] **Step 1: Failing tests**
```ts
it('opens the closing year from Dec 26 to Jan 31', /* '2026-12-25'→null, '2026-12-26'→2026, '2027-01-31'→2026, '2027-02-01'→null */);
it('auto-opens once and marks shown when opened, not when finished', /* hook: push called once with '/recap/2026'; key set before push; second mount → no push */);
it('does not auto-open over a share link', /* getInitialURL → 'badhabits://share?h=…' → no push, key unset */);
it('does not auto-open a year without a recap', );
it('keeps the auto-shown key out of backups', /* isIncludedSettingKey('recap.autoShown.2026', ids) === false and snapshot omits it */);
it('lists years with a recap newest first and opens one', /* Settings section rows 'Your 2027','Your 2026'; press → push '/recap/2026' */);
it('hides the section when no year has a recap', );
```
- [ ] **Step 2: Run `npx jest src/features/recap src/features/settings src/backup`** — Expected: FAIL.
- [ ] **Step 3: Implement**, add the dev seed and gallery button, the CLAUDE.md lines and the README index row.
- [ ] **Step 4: Write `docs/verification/feat-annual-recap.md`** starting with "How to run the app and set up the phone: see [README.md](README.md).", with How notes for: a new EAS dev build (view-shot); seeding a past year from the gallery; changing the phone date (Settings → System → Date & time, automatic off) to Dec 26 and Jan 31 for the auto-open, Feb 1 for none; once-only; a share link during the window; play/tap/hold/close/watch again; TalkBack (no timer, Next/Back, card sentences); reduced motion (Settings → Accessibility → Remove animations); 1.3× font; sharing an image to a chat and to Files and checking it looks the same in light and dark; Settings list; a year under 14 days not listed; cut-down habits never in days/top 3; a record line.
- [ ] **Step 5: Full checks and `npx expo export --platform android`** — Expected: green.
- [ ] **Step 6: Commit** `feat: year in review in Settings and at year end`.
