# Units everywhere (short design)

Date: 2026-11-29. Status: approved by the author in conversation.

**Intent.** Count habits have a "Counting" unit (pages, sessions…) since the UI polish round, but only the Home card, Detail's Today box and the form's slider bubble show it. Everywhere else a count habit reads as a bare number ("move up to 8"). Make the unit appear wherever a count amount is shown, so the app always says what is being counted.

**Goals.** The unit appears with count amounts in: the next-level sentence (`features/detail/nextLevel.ts`), the staircase values (`Staircase.tsx`), Journey (`Journey.tsx`), the Level-up sheet title (`LevelUpSheet.tsx`), the finish screen (`FinishScreen.tsx`), the Completed journey line (`completedModel.ts`), Detail/day-sheet entry rows and their TalkBack labels (`DayEntryRow.tsx`), the form preview (`PreviewBox.tsx`), and the quick-log TalkBack label (`a11yLogLabel` in `homeModel.ts`).

**Non-goals.** Minutes and money (already carry their unit); edit fields (they hold a plain number); notifications; the engine and stored data. Count habits without a unit stay bare, as on the cards.

**Approaches.**
- **One helper (picked):** `formatAmountUnit(value, measure, currency, unit)` in `src/lib/format.ts` returns `"8 pages"` for a count habit with a unit, and exactly `formatAmount(...)` otherwise; every listed place switches to it and passes the habit's unit. One rule, no drift.
- Per-screen string building: drifts apart. Changing `formatAmount` itself: also changes places that must stay bare (edit fields).

**Decisions.**
- Sentences, titles, entries and TalkBack labels carry the unit on every amount ("10 more good days to 8 pages", "Level 3: 8 pages a day", "Delete entry 3 pages").
- Compact lists show it once, on the last value (author-approved call): staircase values "6 · 12 · 18 · 24 · 30 pages" (only the last step label carries the unit; each step's accessibility label carries it), form preview "9 → 15 → 21 pages/day".
- `HabitState` does not carry the unit; callers pass `habit.unit` (or `draft.unit` in the form).

**Tests.** Unit tests for the helper (count with unit, count without unit, minutes, money); one count-with-unit case per touched screen or model.

**Left to the builder.** Exact plumbing of `unit` into each component's props; i18n wording only where a template needs the unit placed differently.
