# Motion polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four motions: the quick-log done state (fill + drawn ✓), the snackbar's enter and exit, a sliding selection pill on both segmented controls, and a pop on Finish's reached step with the success haptic.

**Architecture:** Everything on Reanimated (already used). A new `easing.out` token feeds one `easeOut` curve in `src/ui/motion.ts`. Timing decisions sit in small exported helpers next to each component so tests can pin them; render tests spy on Reanimated calls (the jest mock resolves animations instantly, so tests check *what was asked for*, as `Staircase.motion.test.tsx` already does with `FadeIn.delay`).

**Tech Stack:** Expo SDK 58, React Native, TypeScript strict, react-native-reanimated 4.7, react-native-svg, Jest (jest-expo) + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-12-02-motion-polish-design.md`

All app paths are under `bad-habits/`; run npm/npx commands there.

## Global Constraints

- Reanimated only; animate `transform`, `opacity`, colour and the pill's own `width`; never the layout of other views (MASTER §6).
- Easing: `easing.out` = `cubic-bezier(0.23, 1, 0.32, 1)`, read from `tokens.json`, never re-typed in components.
- Reduced motion (`useMotion().reduced`): quick-log fill and ✓ by a 120ms (`duration.reducedCrossfade`) crossfade, no stroke draw; snackbar fades in/out over 120ms with no movement; the pill jumps; no Finish pop and the haptic stays at the screen's opening. Haptics are never removed.
- Nothing animates on first render; only on a real change (except the snackbar's entrance and the Finish pop, which are the first render's purpose).
- No looping motion. Copy unchanged; no new strings.
- RNTL v14: `render`, `fireEvent`, `act` are awaited. Keep every existing test passing (update only the ones the spec deliberately changes, named in each task).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.

## Review Focus

1. **Home lists remount cards** (tab switch, group reopen, scrolling a recycled row): a card that mounts already done must not replay the fill or the ✓. Pinned in Task 1 ("does not animate on mount").
2. **Log then undo within the fill**: the second change must retarget from where the fill is (a new `withTiming` toward 0 at 150ms), not jump. Pinned in Task 1.
3. **A new notice replaces one that is leaving** (parent re-keys the snackbar): the old one's exit timer must never call `onHide`, or it would clear the new notice. Pinned in Task 2 ("unmounting mid-exit never calls onHide").
4. **Large text or rotation changes the segment sizes** with the same selection: the pill re-places at once (no slide, no stale position). Pinned in Task 3.
5. **Leaving Finish before the pop**: no haptic fires after the screen is gone. Pinned in Task 4.

---

### Task 1: Easing token and the quick-log done state

**Files:**
- Modify: `../design-system/bad-habits/tokens.json` (new top-level group `easing`)
- Modify: `src/theme/tokens.ts` (export `easing`)
- Modify: `src/ui/motion.ts` (export `easeOut`)
- Create: `src/ui/quickLogMotion.ts`
- Modify: `src/ui/QuickLogButton.tsx`
- Test: `src/theme/__tests__/tokens.test.ts`, `src/ui/__tests__/quickLogMotion.test.ts`, `src/ui/__tests__/QuickLogButton.test.tsx`
- Docs: `../design-system/bad-habits/MASTER.md` §6 Quick log row

**Interfaces:**
- Produces: `easing.out: readonly [number, number, number, number]` from `@/theme/tokens`; `easeOut` (a Reanimated `Easing.bezier(...easing.out)`) from `@/ui/motion`. Tasks 2 and 3 use `easeOut`.
- Produces: `fillDuration(done: boolean, reduced: boolean): number`; constants `CHECK_LENGTH = 23`, `CHECK_DELAY_MS = 40`, `CHECK_DRAW_MS = 200` in `src/ui/quickLogMotion.ts`.

- [ ] **Step 1: Write the failing tests**

`tokens.test.ts`: `it('exposes the ease-out curve')` → `expect(easing.out).toEqual([0.23, 1, 0.32, 1])`.

`quickLogMotion.test.ts`:
- `fillDuration(true, false)` → 220; `fillDuration(false, false)` → 150; `fillDuration(true, true)` and `fillDuration(false, true)` → 120.

`QuickLogButton.test.tsx` (spy on `withTiming`/`withDelay` of the mocked `react-native-reanimated`; if `jest.spyOn` cannot replace the export, wrap them in `jest.fn` passthroughs inside the existing `jest.mock` factory):
- `it('does not animate on mount')`: render `done` true, glyph check → no `withTiming` call for the fill or the ✓.
- `it('fills and draws the check when it becomes done')`: render `done` false then rerender `done` true → `withTiming(1, { duration: 220, easing: easeOut })` for the fill; `withDelay(40, withTiming(0, { duration: 200, easing: easeOut }))` for the check's dash offset.
- `it('fills without a check draw on a plus button')`: glyph plus, false → true → the fill call only.
- `it('fades back in 150ms when undone, keeping the check drawn')`: true → false → `withTiming(0, { duration: 150, easing: easeOut })`; no dash-offset animation.
- `it('retargets when undone during the fill')`: false → true → false in succession → the last fill call is `withTiming(0, …150…)`.
- `it('crossfades in 120ms with reduced motion')`: reduced, false → true → fill `withTiming(1, { duration: 120 })`, the ✓ fades (opacity `withTiming(1, { duration: 120 })`), no `withDelay`.
- Existing `icon-check` / `icon-plus` testIDs still resolve.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/theme/__tests__/tokens.test.ts src/ui/__tests__/quickLogMotion.test.ts src/ui/__tests__/QuickLogButton.test.tsx`
Expected: FAIL (`easing` / `fillDuration` not exported, no animation calls).

- [ ] **Step 3: Implement**

- `tokens.json`: `"easing": { "out": { "$value": [0.23, 1, 0.32, 1], "$type": "cubicBezier" } }`. `tokens.ts`: `export const easing = { out: raw.easing.out.$value as [number, number, number, number] }`. `motion.ts`: `export const easeOut = Easing.bezier(...easing.out)`.
- `QuickLogButton`: a `progress` shared value (0 = not done, 1 = done) initialised to the mounted `done`, animated by a `useEffect` on `done` that skips the first run. Background via `interpolateColor(progress, [0, 1], [colors.primarySoft, colors.primary])`; glyph colour likewise `primary → onPrimary` (an animated prop or two stacked glyphs crossfading, implementer's choice).
- The check is our own `Svg` (viewBox `0 0 24 24`) with an `Animated.createAnimatedComponent(Path)` of `d="M20 6 9 17l-5-5"`, `strokeWidth` 1.75, round caps and joins, `strokeDasharray` `CHECK_LENGTH`, animated `strokeDashoffset` (starts at 0 on mount; on becoming done jumps to `CHECK_LENGTH` and draws to 0). Keep testID `icon-check`. Plus stays lucide `Plus`.
- The 0.92 → 1 press spring is untouched.

- [ ] **Step 4: Run the tests to verify they pass**

Same command. Expected: PASS. Then `npm test -- src/ui src/features/home src/features/detail`: PASS.

- [ ] **Step 5: MASTER §6**: Quick log row reads: background fades `primarySoft → primary` (220ms, `easing.out`); on Yes/No the ✓ redraws its stroke (200ms from 40ms); undone fades back in 150ms with the ✓ kept; nothing on first render. Add a line under the table that `easing.out` is the curve for UI motion.

- [ ] **Step 6: Commit**

```bash
git add -A ../design-system/bad-habits src/theme src/ui
git commit -m "feat(motion): quick-log fill and drawn check"
```

### Task 2: Snackbar enter and exit

**Files:**
- Modify: `src/ui/Snackbar.tsx`
- Test: `src/ui/__tests__/Snackbar.test.tsx`
- Docs: MASTER §6 (new row "Notice (snackbar)"); spec, "Calls made by Claude": Undo line (below)

**Interfaces:**
- Consumes: `easeOut` from `@/ui/motion`; `duration.log` (220), `duration.fast` (150), `duration.reducedCrossfade` (120).
- Produces: unchanged props. `onHide` now fires 150ms (reduced: 120ms) after a timeout or the close button.

Spec correction made while planning: callers clear their notice inside `onAction` (`useDeletedNotice.ts:70`) and re-key the snackbar, so it unmounts at once. Delaying the Undo until an exit has played would tie a data write to an animation (and lose it if the screen closes). **Undo stays immediate and the notice leaves without an exit.** Update the spec's Undo line to say this.

- [ ] **Step 1: Write the failing tests** (fake timers, as the file does now)

- `it('enters by fading and rising')`: on mount, opacity `withTiming(1, { duration: 220, easing: easeOut })` and translateY `withTiming(0, …220…)` from 16.
- Change the existing timeout test: `onHide` not called at 5000ms, called at 5150ms; at 5000ms opacity `withTiming(0, { duration: 150, … })` and translateY toward 8.
- `it('plays the exit before the close button hides it')`: press close → `onHide` at +150ms, not before.
- `it('unmounting mid-exit never calls onHide')`: advance to 5000, unmount, advance 1000 → `onHide` not called.
- `it('runs Undo at once')`: press the action → `onAction` called immediately.
- Reduced: enter opacity over 120ms with translateY staying 0; timeout `onHide` at 5120ms.
- The existing swipe tests keep passing unchanged.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/ui/__tests__/Snackbar.test.tsx`
Expected: FAIL on the new and changed tests.

- [ ] **Step 3: Implement**: opacity and translateY shared values; enter in the effect that already resets on a new showing; `hide` becomes "start the exit, then call `onHide` after the exit duration" through the existing `leaveTimer` (cleared on unmount, so Review Focus 3 holds), guarded by `hidden`/`leaving` like the swipe.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/ui/__tests__/Snackbar.test.tsx src/features/logging src/features/home src/features/detail src/features/recap`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui ../design-system/bad-habits/MASTER.md ../docs/superpowers/specs/2026-12-02-motion-polish-design.md
git commit -m "feat(motion): snackbar enters and leaves"
```

### Task 3: Sliding selection pill

**Files:**
- Create: `src/ui/SlidingPill.tsx`
- Modify: `src/ui/SegmentedTabs.tsx`, `src/ui/SegmentedControl.tsx`
- Test: `src/ui/__tests__/SlidingPill.test.tsx`, plus the two existing component tests
- Docs: MASTER §6 (new row "Segmented selection"); `CLAUDE.md` shared pieces (add `SlidingPill`)

**Interfaces:**
- Consumes: `easeOut`; `useMotion().reduced`.
- Produces: `PILL_MS = 180`; `useSlidingPill(selected: number): { onSegmentLayout(index: number): (e: LayoutChangeEvent) => void; ready: boolean; pillStyle: AnimatedStyle }` and `SlidingPill({ style })`, the absolutely placed `surface` fill with a 1px `border` and `radius.sm`, testID `segment-pill`.

- [ ] **Step 1: Write the failing tests** (`SlidingPill.test.tsx`, driving `SegmentedTabs`; fire `layout` events on each segment with `{ nativeEvent: { layout: { x, y: 0, width: 100, height: 40 } } }` at x 0, 108, 216)

- `it('places the pill on the selected segment without sliding')`: after the layouts, `segment-pill` has translateX 0 and width 100; no `withTiming`.
- `it('slides to a new selection')`: press the second tab (parent updates `value`) → `withTiming(108, { duration: 180, easing: easeOut })` for x.
- `it('re-places without sliding when the segments resize')`: new layout events (x 0, 140, 280, width 132) with the same selection → x set directly to the new value, width 132, no `withTiming`.
- `it('jumps with reduced motion')`: reduced, change selection → no `withTiming`, x 108.
- `it('lets the selected segment draw its own fill until measured')`: before layout events, no `segment-pill` and the selected segment has the `surface` background.
- Same placement test once through `SegmentedControl`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/ui/__tests__/SlidingPill.test.tsx`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement**: the hook stores each segment's `x`/`width`; the first full measurement and any measurement change set the shared values directly; a change of `selected` after that animates (`withTiming`, or a direct set when reduced). Both components render `<SlidingPill>` first inside their row (so it sits behind) once `ready`, and drop the selected segment's own `surface`/`border` then. Label colours, accessibility roles and states unchanged; `SegmentedControl`'s read-only look unchanged.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/ui src/features/home src/features/completed src/features/habitForm src/features/settings`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui ../design-system/bad-habits/MASTER.md ../CLAUDE.md
git commit -m "feat(motion): sliding pill on segmented controls"
```

### Task 4: Finish pop, the moved haptic, and the phone checklist

**Files:**
- Modify: `src/features/detail/Staircase.tsx`, `src/features/moments/FinishScreen.tsx`
- Test: `src/features/moments/__tests__/Staircase.motion.test.tsx`, `src/features/moments/__tests__/FinishScreen.test.tsx`
- Docs: MASTER §6 Finish row; create `../docs/verification/feat-motion-polish.md` and index it in `../docs/verification/README.md`

**Interfaces:**
- Produces: `staircaseFillMs(steps: number, enterMs: number): number` = `Math.min((steps - 1) * STAGGER_MS, MAX_TOTAL_MS - enterMs) + enterMs` (when the last step finishes fading in); `POP_SPRING = { damping: 14, stiffness: 220 }`, `POP_SCALE = 1.06`; new `Staircase` prop `pop?: boolean`.

- [ ] **Step 1: Write the failing tests**

`Staircase.motion.test.tsx`:
- `staircaseFillMs(5, 300)` → 540; `staircaseFillMs(20, 300)` → 900.
- `it('pops the current step once the fill ends')`: `animate pop` → exactly one `withDelay(staircaseFillMs(n, 300), withSequence(withSpring(1.06, POP_SPRING), withSpring(1, POP_SPRING)))` call, on the current step (testID `step-<current index>`), for a build-up and a cut-down habit.
- `it('does not pop without pop or with reduced motion')`.

`FinishScreen.test.tsx` (mock `@/lib/feedback`; fake timers in these tests only):
- `it('buzzes with the pop, not on opening')`: build-up habit → `hapticSuccess` not called after render, called once after `staircaseFillMs(steps, 300)`.
- `it('buzzes on opening with reduced motion')` and `it('buzzes on opening for a fixed habit')` (no staircase).
- `it('does not buzz after leaving before the pop')`: unmount early, advance → not called.
- The level-up sheet's `Staircase` passes no `pop` (existing LevelUpSheet tests unchanged).

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/features/moments`
Expected: FAIL on the new tests.

- [ ] **Step 3: Implement**: in `Staircase`, the current step gets an animated `scale` (1 at rest) started in a mount effect when `animate && pop && !reduced`. In `FinishScreen`, keep the existing `waiting` guard and acknowledgement; move `hapticSuccess()` into a timeout of `staircaseFillMs(ladder length, motion.enter)` when the staircase shows and motion is not reduced, else call it at once; clear the timeout on unmount. Pass `pop` to Finish's `Staircase`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/features/moments src/features/detail`
Expected: PASS.

- [ ] **Step 5: Docs**: MASTER §6 Finish row: the reached step pops (scale 1 → 1.06 → 1, spring damping 14 / stiffness 220) when the fill ends, with the Success haptic; reduced motion: no pop, haptic on opening. In the rule "at most one restrained burst on Finish", name the pop as that burst. Checklist `feat-motion-polish.md` (format of `feat-brand-onboarding.md`, How steps for each): quick-log on a Yes/No and a count habit (log, undo fast, reopen Home and a closed group: no replay); Undo notice (enter, timeout exit, close, swipe, Undo immediate, a second delete while one is leaving); pills on Home, Completed, habit form, Settings (tap, large font size, light and dark); Finish on a build-up and a cut-down habit (pop on the reached step, buzz with it); the whole list again with Remove animations on. It needs no new build (JS only) and no data reset.

- [ ] **Step 6: Full check and commit**

Run: `npm run typecheck && npm run lint && npm run format:check && npm test`; from the repo root `python design-system/bad-habits/contrast.py`.
Expected: all green.

```bash
git add src ../design-system/bad-habits/MASTER.md ../docs/verification
git commit -m "feat(motion): finish pop with the success haptic"
```
