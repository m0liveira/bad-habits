# Units Everywhere Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Count habits show their "Counting" unit (pages, sessions…) wherever an amount is shown, not just on the Home card.

**Architecture:** One helper, `formatAmountUnit`, wraps `formatAmount` and appends the unit only for count habits that have one. Pure view-model functions get the unit first (Task 1), then the components (Task 2). No engine or data changes.

**Tech Stack:** Expo SDK 58, React Native, TypeScript strict, i18next, Jest + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-11-29-units-everywhere-design.md`. App paths are relative to `bad-habits/`; run commands there.

## Global Constraints

- Follow `CLAUDE.md`: every user-facing string in `src/i18n/en.ts`; pure `src/domain/` untouched; no engine or data changes.
- Only `measure === 'count'` with a non-blank (trimmed) unit gets a unit; minutes, money and check stay exactly as today; a count habit with `unit` null or blank stays a bare number.
- Sentences, titles, entries and TalkBack labels carry the unit on every amount; compact lists (staircase values, form preview) show it once, on the last value — but each staircase step's accessibility label carries it.
- Edit fields, notifications, engine and stored data do not change.
- `RNTL v14`: `render`/`fireEvent` are async; `await` them.
- Every task ends green: `npm run typecheck && npm run lint && npm run format:check && npm test`; if Expo rewrote `tsconfig.json`, `git checkout -- tsconfig.json` before committing.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A count habit whose unit is only spaces must read as a bare number, never "8 " with a trailing space (Task 1: `treats a blank unit as no unit`).
2. Minutes and money must be unchanged everywhere: "8 min", "€8" (Task 1: `leaves minutes and money untouched`).
3. A long unit on the last staircase step must not overflow its column at 1.3x font (Task 2: last step label uses `numberOfLines={2}`; device check).
4. TalkBack on a staircase step reads the unit even though the visible label omits it (Task 2: `step labels carry the unit`).
5. The form preview updates the unit live while the Counting field is typed (Task 2: `preview shows the unit as it is typed`).

---

### Task 1: The helper and the pure models

**Files:**
- Modify: `src/lib/format.ts`, `src/i18n/en.ts` (add `common.amountWithUnit: '{{amount}} {{unit}}'`; remove `form.amountWithUnit` once Task 2 no longer uses it — in this task keep it), `src/features/home/homeModel.ts` (`a11yLabel`), `src/features/detail/nextLevel.ts`, `src/features/completed/completedModel.ts`
- Test: `src/lib/__tests__/format.test.ts`, `src/features/home/__tests__/homeModel.test.ts`, `src/features/detail/__tests__/nextLevel.test.ts`, `src/features/completed/__tests__/completedModel.test.ts` (create if missing)

**Interfaces:**
- Produces: `formatAmountUnit(value: number, measure: Measure, currency: AppSettings['currency'], unit: string | null | undefined, t: TFunction): string` in `src/lib/format.ts` → `t('common.amountWithUnit', { amount: formatAmount(value, measure, currency), unit: unit.trim() })` when `measure === 'count'` and `unit?.trim()` is non-empty, else `formatAmount(value, measure, currency)`.
- Produces: `nextLevelSentence(s, today, t, currency, unit?: string | null)` (new last parameter; every target amount uses `formatAmountUnit`); `journeyText(...)` gains a trailing `unit?: string | null` parameter used for its amounts; `a11yLabel` reads `h.unit` (so "Log 1 for Read. 3 of 8 pages today.").

- [ ] **Step 1: Write the failing tests**

```ts
// format.test.ts
it('adds the unit to count amounts', () => {
  expect(formatAmountUnit(8, 'count', 'EUR', 'pages', t)).toBe('8 pages');
});
it('treats a blank or missing unit as no unit', () => {
  expect(formatAmountUnit(8, 'count', 'EUR', '   ', t)).toBe('8');
  expect(formatAmountUnit(8, 'count', 'EUR', null, t)).toBe('8');
});
it('leaves minutes and money untouched', () => {
  expect(formatAmountUnit(8, 'minutes', 'EUR', 'pages', t)).toBe('8 min');
  expect(formatAmountUnit(800, 'money', 'EUR', 'pages', t)).toBe('€8');
});
// homeModel.test.ts
it('names the unit in the log button label', () => {
  expect(model(gym({ unit: 'sessions', target: 2, logs: [1] })).a11yLogLabel).toBe(
    'Log 1 for Gym. 1 of 2 sessions this week.',
  );
});
// nextLevel.test.ts (count build-up state with unit 'pages')
it('names the unit in the next-level sentence', () => {
  expect(nextLevelSentence(countState, TODAY, t, 'EUR', 'pages')).toMatch(/move up to \d+ pages\./);
});
// completedModel.test.ts
it('names the unit in the journey line', () => {
  expect(journeyText(/* finished count habit, existing args */, 'pages')).toMatch(/^\d+ pages → \d+ pages/);
});
```

(Use the existing fixtures/helpers in each test file; `gym` takes `unit` already.)

- [ ] **Step 2: Run `npx jest src/lib src/features/home src/features/detail/__tests__/nextLevel.test.ts src/features/completed`** — Expected: FAIL.
- [ ] **Step 3: Implement the helper and switch the three models to it.** Callers of `nextLevelSentence` and `journeyText` pass `habit.unit` (DetailScreen / NextLevelMeter, CompletedScreen) — update them in this task so the suite stays green.
- [ ] **Step 4: Run the full checks** — Expected: green.
- [ ] **Step 5: Commit** `feat: units in sentences, journey lines and log labels`.

---

### Task 2: The components

**Files:**
- Modify: `src/features/detail/Staircase.tsx` (new prop `unit?: string | null`), `src/features/detail/Journey.tsx`, `src/features/moments/LevelUpSheet.tsx`, `src/features/moments/FinishScreen.tsx`, `src/features/detail/DayEntryRow.tsx` (new prop `unit?: string | null`; label and TalkBack "Delete entry 3 pages" / "Edit entry 3 pages"), `src/features/detail/DaySheet.tsx` + `src/features/detail/DetailScreen.tsx` (pass `habit.unit`), `src/features/habitForm/PreviewBox.tsx`, `src/features/habitForm/KindFields.tsx` (use `formatAmountUnit`; drop `form.amountWithUnit` from en.ts)
- Test: `src/features/detail/__tests__/DetailScreen.test.tsx`, `src/features/moments/__tests__/*.test.tsx`, `src/features/habitForm/__tests__/HabitFormScreen.test.tsx`

**Interfaces:**
- Consumes: Task 1 `formatAmountUnit(value, measure, currency, unit, t)`.
- Staircase: visible values bare except the last step, which uses `formatAmountUnit` with `numberOfLines={2}`; every step's `accessibilityLabel` (`detail.stepLabel` / `stepLabelHere`) uses `formatAmountUnit`.
- PreviewBox ladder: values joined as today, the last one via `formatAmountUnit` ("9 → 15 → 21 pages/day"), using `draft.unit` (only when `draft.measure === 'count'`).
- LevelUpSheet title "Level 3: 8 pages a day"; FinishScreen journey/summary amounts; Journey amounts — all via `formatAmountUnit` with the habit's unit (read the habit from the store where the component only has the state).

- [ ] **Step 1: Write the failing tests**

```tsx
it('shows the unit on the last step and in every step label', async () => {
  // Detail of a count build-up habit with unit 'pages' (ladder ends at 30)
  expect(screen.getByText('30 pages')).toBeTruthy();
  expect(screen.getByLabelText(/^Level 1: \d+ pages/)).toBeTruthy();
});
it('names the unit on today’s entries', async () => {
  // count habit with unit 'pages' and a 3-page entry today
  expect(screen.getByLabelText('Delete entry 3 pages')).toBeTruthy();
});
it('names the unit in the level-up title', async () => { /* 'Level 2: N pages a day' */ });
it('preview shows the unit as it is typed', async () => {
  // create: Count, Final goal 30, Counting 'pages' → preview ends with '30 pages/day'; change to 'reps' → '30 reps/day'
});
it('keeps minutes habits unchanged', async () => { /* existing '6 → 12 → 18 → 24 → 30 min/day' preview still passes */ });
```

- [ ] **Step 2: Run `npx jest src/features/detail src/features/moments src/features/habitForm`** — Expected: FAIL.
- [ ] **Step 3: Implement**; remove `form.amountWithUnit` and update `src/i18n/__tests__/en.test.ts` if it references it.
- [ ] **Step 4: Run the full checks and `npx expo export --platform android`** (revert any `tsconfig.json` rewrite) — Expected: green.
- [ ] **Step 5: Add to `docs/verification/phase-1-device-checklist.md`** a short section "Units everywhere": a count habit with a unit shows it in the next-level sentence, staircase (last step), level-up sheet, finish screen, Completed journey line, today's entries and the form preview; TalkBack reads it on steps, entries and the log button; a long unit on the last step at 1.3x font doesn't overflow; minutes and money unchanged.
- [ ] **Step 6: Commit** `feat: units on steps, entries, moments and the preview`.
