# Splash in the chosen theme and animated onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The native splash (and the overlay matching it) follows the app's Theme setting on Android 12+, and each onboarding page animates its art when shown.

**Architecture:** A local Expo module calls `UiModeManager.setApplicationNightMode`; a small hook applies `settings.theme` through it. Onboarding pages get an `active` flag and Reanimated entrances gated by `useMotion()`.

**Tech Stack:** Expo SDK 58 (expo-modules-core, local module in `bad-habits/modules/`), Kotlin, React Native 0.88, Reanimated, Jest + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-12-02-brand-and-onboarding-design.md`, §11 (and §6-7 for context).

App paths are relative to `bad-habits/`.

## Global Constraints

- The branch's existing constraints (`docs/superpowers/plans/2026-12-02-brand-and-onboarding.md`, Global Constraints) all apply, except: one native module is approved, the local `modules/app-night-mode` (Android only, Kotlin, no third-party dependency); nothing else native.
- The module is a no-op where it can't work (Expo Go, iOS, API < 31) and never throws into JS; JS calls are fire-and-forget with errors logged.
- Reduced motion shows every page in its final state at once; TalkBack labels unchanged; colour never the only sign.
- Before each commit: typecheck, lint (no warnings), format:check, `npx jest --maxWorkers=2` green. Commits end with a `Co-Authored-By:` line naming the model.

## Review Focus

1. Changing the Theme while the app is open: no activity restart that loses state (typing, an open sheet), no flash; the status bar icons follow. (Task 1)
2. A cold start after choosing Dark on a light phone (and the reverse, and back to Device): the native splash and the overlay's first frame agree. (Task 1)
3. Expo Go, iOS, Android 11: nothing breaks, the module is absent or does nothing. (Task 1)
4. Swiping fast across pages, or back and forth: animations restart cleanly, never stuck half-drawn, never on a hidden page. (Task 2)
5. Reduced motion and the largest font: final state at once, layout unchanged. (Task 2)

---

### Task 1: The splash follows the app's Theme

**Files:**
- Create: `modules/app-night-mode/{expo-module.config.json,index.ts,android/build.gradle,android/src/main/java/.../AppNightModeModule.kt}` (layout per `npx create-expo-module --local` for SDK 58), `src/theme/useAppNightMode.ts`
- Modify: the component that owns the theme (`ThemeProvider` or `AppProviders`) to mount the hook; `jest.setup.ts` (mock the module); `CLAUDE.md` (the native module and why); `MASTER.md` (splash theme); checklist `docs/verification/feat-brand-onboarding.md`
- Test: `src/theme/__tests__/useAppNightMode.test.tsx`

**Interfaces:**
- `setAppNightMode(mode: 'system' | 'light' | 'dark'): void` from `modules/app-night-mode` — Android API ≥ 31: `UiModeManager.setApplicationNightMode(MODE_NIGHT_AUTO | NO | YES)`; otherwise nothing. Missing native module (Expo Go, tests) → a JS no-op.
- `useAppNightMode()`: calls it with `settings.theme` on mount and on every change (a restore and Delete all change the setting through the store, so they are covered).

- [ ] **Step 1: Write the failing tests.** The hook calls `setAppNightMode` with the stored theme at start, again on each change (light, dark, system), after `applyBackup` that changes it, and not again for unrelated store changes; a throwing native call is logged, not thrown; the JS wrapper is a no-op when the native module is missing.
- [ ] **Step 2: Run** `npx jest src/theme` — Expected: FAIL.
- [ ] **Step 3: Implement.** Check the generated Android manifest's `configChanges` includes `uiMode` (Expo's default) so a night-mode change doesn't recreate the activity; if it doesn't, say so in the report and add it via the existing config-plugin pattern. Kotlin: guard `Build.VERSION.SDK_INT >= 31`, catch and log.
- [ ] **Step 4: Run** the same tests, the full check, and `npx expo export --platform android` (revert any tsconfig rewrite) — Expected: PASS, bundle compiles.
- [ ] **Step 5: Checklist** section **Splash theme** (needs the new build): Dark on a light phone, Light on a dark phone, back to Device, each followed by a full close and cold start; change the Theme with the form open (nothing lost); status bar icons.
- [ ] **Step 6: Commit** `feat: the splash follows the app's theme`.

### Task 2: Animated onboarding

**Files:**
- Modify: `src/features/onboarding/{pages.tsx,OnboardingScreen.tsx}`, `MASTER.md` (motion table), checklist
- Test: `src/features/onboarding/__tests__/{pages,OnboardingScreen}.test.tsx`

**Interfaces:**
- Each page's art takes `active: boolean` (true when it is the current page) and replays its entrance when it turns true; the screen passes it.

Animations (spec §11): Hello, the sprout grows from its ground and blinks (reuse the splash's growth if it can be shared without coupling to the overlay); Levels, steps rise one by one, the current last; Misses, ticks fill in, the miss a hollow ring, the comeback tick pops in green; Why, the two lines appear in turn; title and body ease in after the art; the current dot stretches. 0.6–0.9 s, no loop.

- [ ] **Step 1: Write the failing tests.** Art receives `active` per page; turning active starts the entrance (Reanimated targets asserted, with fake timers), turning inactive and active again replays it; an inactive page holds its starting state (so a neighbour seen mid-swipe never pops from finished to empty; it plays on arrival), never a half-drawn one; reduced motion: final state at once, no timing calls; accessibility labels unchanged.
- [ ] **Step 2: Run** `npx jest src/features/onboarding` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** lines in **Onboarding**: each page animates once when shown, again on swiping back; fast swipes; reduced motion.
- [ ] **Step 6: Commit** `feat: onboarding pages animate their art`.
