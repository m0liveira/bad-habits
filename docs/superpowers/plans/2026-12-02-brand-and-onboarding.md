# Logo, animated splash and onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The sprout-with-horns logo everywhere, a one-second animated splash that grows out of the native one, and a four-page onboarding on a fresh phone.

**Architecture:** One logo definition (`design-system/bad-habits/logo/logo.json`: viewBox and the shapes as SVG paths with token colour names) feeds both a dev-only render script (SVG files and every PNG Expo needs) and the app's `Logo` component (react-native-svg). The animated splash is an overlay in the root layout, after the startup gate. Onboarding is an Expo Router route that the startup flow shows before Today; "seen" is a device setting.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, react-native-svg, Reanimated, expo-splash-screen, Expo Router, Zustand, Jest + RNTL v14 (async), `@resvg/resvg-js` as a dev dependency only.

**Spec:** `docs/superpowers/specs/2026-12-02-brand-and-onboarding-design.md` (all of it).

App paths are relative to `bad-habits/`; `docs/` and `design-system/` are at the repo root.

## Global Constraints

- All `CLAUDE.md` rules: tokens only through `useTheme()` in components (the logo's colours are token names resolved at render; the render script reads `tokens.json`); strings in `src/i18n/en.ts`; `src/domain/` untouched; `ConfirmDialog`, never `Alert`.
- No change to the engine, `src/data/schema.ts`, `drizzle/`, `BACKUP_FORMAT` or `SHARE_VERSION`. No new native module: `@resvg/resvg-js` is a devDependency used only by the script, never imported by app code.
- Anti-goals: the author's phone with habits never shows onboarding by itself; the splash never delays a notification tap or a shared link and can always be skipped; no visible jump between the native splash and the overlay; kind copy (MASTER §7).
- Reduced motion (`useMotion()`), TalkBack and large text for everything new; colour never the only sign.
- Graphify-first (`docs/HANDOFF.md` §1), local only; never commit `graphify-out/`.
- Create and edit files with Write/Edit, not scripts, heredocs or `printf`. Never commit `tsconfig.json` or `docs/HANDOFF.md`.
- Tests first: run them and record the failures before implementing. Lint prints no warnings.
- Each task that changes what the author sees appends its section to `docs/verification/feat-brand-onboarding.md` (created in Task 1, indexed in `docs/verification/README.md`), each item with a **How** note in the style of `feat-polish-settings.md`. Its top says the icon and native splash need a new EAS build (development profile) and the rest is a JS reload; onboarding checks use a test install or Settings' replay, never clearing the author's data.
- Before each commit, in `bad-habits/`: `npm run typecheck && npm run lint && npm run format:check && npm test` green. Commit messages end with a `Co-Authored-By:` line naming the model that wrote them.

## Review Focus

1. A cold start from a notification Done/open tap or a `badhabits://share` link: no splash animation, no onboarding, the tapped thing shows at once. (Tasks 2, 3)
2. The author's phone after the update (habits, no onboarding key): onboarding never shows; a backup restore later neither shows nor hides it. (Task 3)
3. Light/dark mismatch between the phone and the app's Theme setting, and reduced motion on: the first overlay frame equals the native splash; nothing flashes. (Task 2)
4. Onboarding at the largest font on a 320dp screen and with TalkBack: every page readable and scrollable, buttons reachable, Skip and Back always work. (Task 4)
5. The app killed mid-onboarding, or the form left without saving from "Add your first habit": the next launch is sensible (onboarding again, or Today) and never loops. (Tasks 3, 4)

---

### Task 1: The logo, its files and the app icon

**Files:**
- Create: `design-system/bad-habits/logo/{logo.json,README.md}`, `scripts/renderBrand.mjs` (in `bad-habits/`), `src/features/brand/{Logo.tsx,logoShapes.ts}`
- Generate (committed): `design-system/bad-habits/logo/{logo.svg,logo-foreground.svg,logo-monochrome.svg,splash.svg,splash-dark.svg}`, `assets/{icon.png,android-icon-foreground.png,android-icon-background.png,android-icon-monochrome.png,splash-icon.png,splash-icon-dark.png,favicon.png}`
- Modify: `package.json` (devDependency `@resvg/resvg-js`, script `brand:icons`), `app.json` (splash `imageWidth`, `dark` variant), `MASTER.md`, `CLAUDE.md`, `docs/verification/README.md`
- Create: `docs/verification/feat-brand-onboarding.md`
- Test: `src/features/brand/__tests__/{logoShapes,Logo}.test.ts*`, `scripts/__tests__/renderBrand.test.ts` (or beside the script, as jest config allows)

**Interfaces:**
- `logo.json`: `{ viewBox: 108, shapes: [{ id, d, fill: 'bg'|'primary'|'miss'|'eye', layer: 'background'|'ground'|'sprout'|'eyes' }] }` (eyes use the background colour). The ground is drawn after the stem.
- `logoShapes.ts`: `logoShapes(scheme: 'light'|'dark'): { id; d; color }[]` resolving token names from `tokens.json`; `SPLASH_IMAGE_WIDTH` (the dp width set in `app.json`'s `imageWidth`).
- `Logo({ size, scheme?, clip?: 'circle'|'none', parts? })`: draws the logo; `parts` lets Task 2 animate the ground and sprout separately.
- Script outputs: `icon.png` 1024×1024; adaptive foreground and background 432×432; monochrome 432×432 single colour on transparent; splash images square on transparent, sized for `imageWidth` at the densest screen; favicon 48×48.

- [ ] **Step 1: Write the failing tests.** `logoShapes`: every shape inside the 108 grid; the sprout and the ground's top inside the central 66-unit safe zone (bounding boxes from the path data); light and dark resolve to the `bg`/`primary`/`miss` tokens of each scheme; ground drawn after the stem. Script (run on a temp dir): writes every file at the sizes above; the monochrome PNG has one colour plus transparency; running twice gives identical bytes. `Logo`: renders one path per shape with the scheme's colours; `clip="circle"` clips to a circle.
- [ ] **Step 2: Run** `npx jest src/features/brand scripts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Take the geometry from the brainstorm sketch (`.superpowers/brainstorm/4540-1796173006/content/sprout-soil-v2.html`, symbol `c2`), refined within spec §5. `app.json`: splash image `./assets/splash-icon.png`, `imageWidth` = `SPLASH_IMAGE_WIDTH`, `dark: { image: './assets/splash-icon-dark.png', backgroundColor: '#191815' }`; icon and adaptive paths unchanged. README: how to change the logo and regenerate. MASTER: a Logo section (the drawing, colours, safe zone, where it's used). CLAUDE.md: where the logo lives and `npm run brand:icons`.
- [ ] **Step 4: Run** the same tests, `npm run brand:icons`, then the full check — Expected: PASS; `git status` shows only the intended files.
- [ ] **Step 5: Checklist** (title, README index, the EAS build note, backup note) section **Icon**: launcher icon on the Pixel's home screen with each icon shape, themed icons on, light and dark wallpaper, app drawer, settings' app list; nothing important cut.
- [ ] **Step 6: Commit** `feat: the sprout logo, its files and the app icon`.

### Task 2: The animated splash

**Files:**
- Create: `src/features/brand/{SplashOverlay.tsx,launchSource.ts}`
- Modify: `app/_layout.tsx` (mount the overlay after the gate), `src/shell/StartupGate.tsx` only if the hand-over needs a signal, `MASTER.md` (motion table), checklist
- Test: `src/features/brand/__tests__/{SplashOverlay,launchSource}.test.tsx`, `app/__tests__/` as needed

**Interfaces:**
- Consumes: `Logo` with `parts` and `clip`, `SPLASH_IMAGE_WIDTH` (Task 1).
- Produces: `launchSource(): Promise<'plain' | 'notification' | 'link'>` — `notification` when `Notifications.getLastNotificationResponse()` is set at launch, `link` when `Linking.getInitialURL()` is a share link (`isShareLink`) or any other app link except the dev launcher's; used by Task 3. `SplashOverlay({ onDone })`: plays once per cold start.

Behaviour (spec §6): first frame = the native splash (phone's colour scheme from `useColorScheme()`, not the app's Theme; circle-clipped logo at `SPLASH_IMAGE_WIDTH`, centred); then about one second: the circle opens until the ground spans the screen, the sprout grows a little, one blink; then it fades into the app (the app's own theme behind it). A tap skips. Not played for `notification` or `link`; reduced motion: a short hold then the crossfade; hidden from screen readers; never on resume.

- [ ] **Step 1: Write the failing tests.** `launchSource` for each case (no response and no URL; a notification response; a share link; the dev launcher URL counts as plain; a rejecting `getInitialURL` counts as plain). `SplashOverlay`: first frame matches (background colour per phone scheme, circle clip, size); `onDone` after the animation with fake timers; a tap calls `onDone` at once; reduced motion: no growth, crossfade only; `importantForAccessibility` hides it; renders nothing for `notification`/`link`; a phone in dark with the app set to Light starts dark (Review Focus 3). Layout test: the overlay mounts once and not again on an AppState change.
- [ ] **Step 2: Run** `npx jest src/features/brand app` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Splash**: cold start light and dark (phone), the app's Theme set opposite to the phone, reduced motion, a tap skips, from a reminder notification and from a shared-habit QR nothing plays, resume plays nothing, no jump at the hand-over (needs the new build).
- [ ] **Step 6: Commit** `feat: the splash grows the sprout out of the native one`.

### Task 3: When onboarding shows

**Files:**
- Create: `src/features/onboarding/onboardingGate.ts`
- Modify: `src/backup/backupFile.ts` (`DEVICE_SETTING_KEYS` gains `onboarding.seen`), `src/state/store.ts` (state `onboardingSeen`, actions `markOnboardingSeen()`, loaded in `init()`, kept by `applyBackup`'s reload), `app/_layout.tsx` or `StartupGate.tsx` (redirect on first run), `CLAUDE.md` (device key)
- Test: `onboardingGate.test.ts`, `store.test.ts`, `backupFile.test.ts`, a layout/navigation test in `app/__tests__/`

**Interfaces:**
- Consumes: `launchSource` (Task 2).
- Produces: `shouldShowOnboarding(a: { seen: boolean; habitCount: number; source: 'plain'|'notification'|'link' }): 'show' | 'markSeen' | 'skip'` — `seen` → `skip`; habits exist → `markSeen` (silently, the author's phone); `notification`/`link` → `skip` (stays unseen); else `show`. Store: `onboardingSeen: boolean`, `markOnboardingSeen(): void` (writes the device key; a failed write is logged, not thrown). Route `/onboarding` (Task 4) receives `mode: 'first' | 'replay'`.

- [ ] **Step 1: Write the failing tests.** The gate's truth table; the store loads and writes `onboarding.seen`; a restore keeps the phone's value (not exported, not imported; both directions); first launch with no habits redirects to `/onboarding?mode=first` as the root (no Today underneath), with habits marks seen and shows Today, from a notification or a link does neither (Review Focus 1, 2); a launch after seen shows Today.
- [ ] **Step 2: Run** `npx jest src/features/onboarding src/state src/backup app` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Commit** `feat: onboarding shows once, on a fresh phone`.

### Task 4: The onboarding pages and the Settings row

**Files:**
- Create: `app/onboarding.tsx`, `src/features/onboarding/{OnboardingScreen.tsx,pages.tsx}` (page illustrations from `Logo` and the app's pieces, such as Detail's `Staircase` look)
- Modify: `src/shell/AppStack.tsx` (the route: `fullScreenModal` for replay, plain for first run as the gate needs), `src/features/settings/SettingsScreen.tsx` (About card row), `src/i18n/en.ts`, `MASTER.md`
- Test: `src/features/onboarding/__tests__/OnboardingScreen.test.tsx`, `SettingsScreen.test.tsx`

**Interfaces:**
- Consumes: `markOnboardingSeen`, the route modes (Task 3), `Logo` (Task 1).

Copy (spec §7; the builder may polish wording within MASTER §7, meaning fixed): `onboarding.skip: 'Skip'`, `next: 'Next'`, `page: 'Page {{n}} of {{total}}'`, `helloTitle: 'Small steps, every day.'`, `helloBody: 'Bad Habits helps you change gradually, one small step at a time.'`, `levelsTitle: 'Start smaller than your goal.'`, `levelsBody: "Each level asks a little more. When you've kept it up, the app raises the goal, and you choose how far you go."`, `missesTitle: 'Missing a day is fine.'`, `missesBody: 'One miss changes nothing. Only a second in a row counts, and coming back after a miss is noticed. No red, no guilt.'`, `whyTitle: 'Know why it matters.'`, `whyBody: 'Each habit carries your reason and an "I am someone who…" line, so the reason is always in front of you.'`, `addFirst: 'Add your first habit'`, `notNow: 'Not now'`, `done: 'Done'`; `settings.howItWorks: 'How Bad Habits works'`.

- [ ] **Step 1: Write the failing tests.** Four pages in order; Next and swipe move; dots read `Page 2 of 4`; Skip on every page marks seen and goes to Today (first) or back (replay); Back on page 1 (first) goes to Today and marks seen; Back on a later page goes to the previous page; the last page: **Add your first habit** marks seen, replaces with Today and opens the form; **Not now** marks seen and goes to Today; replay with habits shows **Done** (back to Settings) instead of Add; a double press acts once; reduced motion: page changes don't animate; each page is one accessible stop with its title and body; at 2× font the page scrolls and the buttons stay reachable (Review Focus 4); killed before finishing → still unseen (Review Focus 5). Settings: the About card has **How Bad Habits works**, which opens `/onboarding?mode=replay`.
- [ ] **Step 2: Run** `npx jest src/features/onboarding src/features/settings` — Expected: FAIL.
- [ ] **Step 3: Implement.** Horizontal paged scroll (`pagingEnabled`), Skip top right, dots and Next at the bottom, `useBottomSpace`/safe areas as other screens; illustrations in tokens, light and dark.
- [ ] **Step 4: Run** the same tests, then the full check — Expected: PASS.
- [ ] **Step 5: Checklist** section **Onboarding** (a test install, or Settings → How Bad Habits works; never clear the real data): each page, swipe and Next, Skip, Back, Add your first habit, Not now, replay's Done, light and dark, largest font on a small screen, TalkBack, reduced motion.
- [ ] **Step 6: Commit** `feat: onboarding explains gradual levels and gentle misses`.
