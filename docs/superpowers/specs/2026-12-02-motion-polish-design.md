# Motion polish: design

Date: 2026-12-02. Branch: `feat/motion-polish`. Size: a small change (short design).

## Intent

Four places where the app teleports a change it should show, picked by a read-only sweep (Emil Kowalski's `find-animation-opportunities`) and approved by the author. Two of them fill gaps where MASTER §6 already promises motion the code never built (the quick-log ✓ stroke, the Finish burst). The goal is that logging and the small moments around it feel finished, while the Calm journal look stays quiet: motion here is fast, purposeful and never decorative.

## Goals

1. **Quick-log done state** (`src/ui/QuickLogButton.tsx`): when `done` changes, the background fades `primarySoft` → `primary` (`duration.log`, 220ms, `easing.out`); on a Yes/No habit the ✓ redraws its stroke in `onPrimary` (200ms, starting 40ms in). Undone: the background fades back in `duration.fast` (150ms); the ✓ stays drawn, only its colour returns to `primary` (undrawing would leave an empty button). The existing 0.92 → 1 press spring stays.
2. **Snackbar enter and exit** (`src/ui/Snackbar.tsx`): enters with `translateY` 16 → 0 and opacity 0 → 1 (220ms, `easing.out`); a timeout or the close button leaves with opacity → 0 and `translateY` → 8 (150ms) and only then calls `onHide`. The swipe fly-out stays as it is.
3. **Sliding selection pill** in both `SegmentedTabs` (Home, Completed) and `SegmentedControl` (habit form, Settings): one pill behind the segments slides on `translateX` to the chosen one and takes its width (180ms, `easing.out`, no bounce). Label colours stay instant.
4. **Finish pop** (`FinishScreen` → `Staircase`): once the staircase has filled, the current step (the one with the dot, the step reached; for cut-down habits not the tallest) pops, scale 1 → 1.06 → 1 on a spring (damping 14, stiffness 220, about 300ms), and the success haptic moves from the screen's opening to that moment. Only Finish asks for it; the level-up sheet's staircase doesn't pop.

## Non-goals

Home cards moving when a group opens or closes, list staggers on Home, numbers that count up, a press scale on every button, animated empty states (rejected in the sweep: frequency or function). Screen transitions stay the platform default.

## Anti-goals

Motion that delays the next tap; anything that loops; layout animation (MASTER §6); an animation that replays on every Home visit instead of on a real change; ignoring reduced motion.

## Constraints

- Reanimated only (already used); `transform`, `opacity` and colour, never layout width/height (the pill's width is a transform-free `width` set on a measured, absolutely placed view: it is the pill's own size, not the layout of its siblings).
- **Reduced motion** (`useMotion().reduced`), following MASTER §6 and the chevron's precedent: quick-log background and ✓ appear by a 120ms crossfade, no stroke draw; the snackbar fades in and out over 120ms with no movement; the pill jumps; no Finish pop, and the haptic stays at the screen's opening. Haptics are never removed.
- Token-driven: add `easing.out` = `cubic-bezier(0.23, 1, 0.32, 1)` to `tokens.json` (`$type: cubicBezier`) and export it from `src/theme/tokens.ts` (as `easing`) and as `easeOut` from `src/ui/motion.ts`, next to `duration`. No raw values in components.
- Tests with RNTL v14 (awaited), Reanimated's jest setup; existing quick-log, snackbar, tabs, control, staircase and Finish tests keep passing.

## Approaches

- **Chosen:** all four on Reanimated, the app's existing library. The ✓ is our own copy of the lucide check path on `react-native-svg` with an animated `strokeDashoffset`. A shared `useSlidingPill` hook plus pill view in `src/ui/` serves both segmented components (measured with `onLayout`). The snackbar gets an internal showing → leaving phase. The pop lives in `Staircase` behind an option only Finish passes.
- Dropped: RN `Animated` / `LayoutAnimation` (a second system; layout animation breaks MASTER §6). A clip-reveal for the ✓ (wipes in a straight line, doesn't read as drawing). A copy of the pill code in each component (they would drift). Reanimated `exiting=` for the snackbar (the parent unmounts it through `key`; harder to time and test).

## Decided with the author

All four suggestions; the pill on `SegmentedControl` too; values as in Goals.

## Calls made by Claude (open to correction)

- The ✓/background animate only when `done` changes while mounted (a log from anywhere: the button, the day sheet, a notification, the day rolling over), never on first render.
- Undone keeps the ✓ drawn (colour change only).
- The Finish haptic moves to the pop; under reduced motion it stays at the opening.
- Undo on the snackbar runs at once and the notice leaves without an exit: the screen clears it inside `onAction`, and a data write must not wait on an animation.

## Left to the builder

Exact shared-value wiring, how the pill handles the first layout (no slide on mount: it starts in place), test seams for timing, and updating MASTER §6 (new rows for the snackbar, the pill and the Finish pop; the quick-log row then matches the code) and `CLAUDE.md`'s shared-pieces list. A phone checklist `docs/verification/feat-motion-polish.md`, indexed in its README, including a reduced-motion pass.
