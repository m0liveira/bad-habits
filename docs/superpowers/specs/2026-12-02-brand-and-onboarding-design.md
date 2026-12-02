# Bad Habits: logo, animated splash and onboarding

Written 2026-12-02 from the brainstorm with the author. Branch `feat/brand-onboarding`. CLAUDE.md, the main spec (`2026-11-26-bad-habits-design.md`) and `design-system/bad-habits/MASTER.md` still bind; where this document and MASTER disagree, this document wins for the logo, splash and onboarding.

## 1. Intent

The app does everything it is for. What it lacks is a face and a first minute: Expo's placeholder icon and splash are still in place, and a new person meets Today with no idea how the app thinks. This round gives it a playful logo built on the name, a short animated splash that brings that logo to life, and an onboarding that explains gradual levels and gentle misses. It is the author's daily tool and a portfolio piece, so the first impression matters for both.

## 2. Goals, non-goals, anti-goals

**Goals**
- A logo used everywhere: launcher icon (adaptive, round, themed), native splash, the animated splash, onboarding.
- A splash that animates the logo in about a second on every cold start.
- An onboarding of four short pages explaining how the app thinks, shown once on a fresh phone and replayable from Settings.

**Non-goals**
- A first-habit wizard, reminder permission or any data entry in onboarding (it ends with an "Add your first habit" button that opens the existing form).
- Store listing assets, a wordmark, a website, other languages.
- Any change to the engine, database, backup format or share link.

**Anti-goals** (failure even if it works)
- The author's phone, full of data, suddenly showing onboarding after the update.
- A splash that delays what the person tapped (a notification, a shared habit link) or that can't be skipped.
- Copy that shames, or onboarding that promises more than the app does.
- A visible jump between the native splash and the animated one.

## 3. Constraints

- Offline, Android first (Google Pixel), iOS builds via EAS and runs in Expo Go. Expo SDK 58, TypeScript strict.
- No new native module. The icon and the native splash image need a new EAS build; everything else is a JS reload.
- Tokens only through `useTheme()` in components; strings in `src/i18n/en.ts`; `src/domain/` untouched.
- Reduced motion (`useMotion()`), TalkBack and large text for everything new. Colour is never the only sign.

## 4. Approaches (decided)

- **Splash animation: the app's own animation (picked)**, drawn with react-native-svg and animated with Reanimated, both already in the app, after Expo's native splash hands over. Over Lottie (a new native module and a separate design tool) and Android 12's animated splash icon (Android-only, about a second at most, native configuration on every change).
- **Icon files: one master SVG with a render script (picked)**: `design-system/bad-habits/logo/` holds the master drawing; a dev-only Node script renders every PNG Expo needs from it. Over hand-exported PNGs (they drift as soon as the logo changes). The renderer is a dev dependency only.
- **Onboarding**: one sensible way: an Expo Router route shown before Today by the startup check, its pages a horizontal paged scroll (no new module), "seen" stored as a phone-only setting.

## 5. The logo (decided with the author)

Direction **C2, the sprout with horns, ground across**:
- A forest-green sprout (`primary` #3F6B4C) whose two leaves are cheeky horns, with two small paper-coloured eyes; it grows out of uneven clay ground (`miss` #A0644E) that runs edge to edge across the bottom; the background is paper (`bg` #F6F1E7).
- **The stem starts inside the ground, and the ground is drawn over it**, so no rounded stem end shows (the author asked for this). Edges sit on whole units of the 108-unit adaptive icon grid.
- The brainstorm sketch is the reference: `.superpowers/brainstorm/4540-1796173006/content/sprout-soil-v2.html`, symbol `c2` (git-ignored scratch; the builder copies its geometry into the master SVG). Refinement (curves, proportions, eye size) is the builder's, keeping the character; the author sees the result on the checklist.

Files (builder's layout, these names suggested): `logo.svg` (full icon), `logo-foreground.svg` (sprout and ground on transparent), `logo-monochrome.svg` (one colour, for Android 13 themed icons). Outputs: `assets/icon.png` 1024, `android-icon-foreground.png` and `android-icon-background.png` (432, adaptive), `android-icon-monochrome.png`, `splash-icon.png` (and a dark variant), `favicon.png`. The script is run by an npm script (`npm run brand:icons`), output committed.

Constraints on the drawing: the sprout and the top of the ground stay inside the adaptive icon's safe zone (the central 66 of 108 units), because launchers mask to circles and squircles; the ground may bleed to the edges since it is background-like. The monochrome version is a single solid shape that still reads (sprout and ground as one silhouette, eyes cut out).

## 6. The splash

**Native (still):** since Android 12 the system splash shows the app's image clipped to a circle on a plain background, so the ground can't run edge to edge here. `expo-splash-screen` shows the logo's sprout and ground on paper inside that circle, like the round launcher icon; in dark mode, the dark `bg` (#191815) with a dark-mode variant of the image (sprout in the dark `primary`, ground in the dark `miss`). Image size fixed in the plugin config (`imageWidth`), so the animated splash can start exactly where it ends.

**Animated (JS), on every cold start:**
- When the startup gate is ready and the native splash hides, an overlay on the full screen in the same background shows the same drawing at the same size and position, then plays about 1 second (**the circle opens up**, decided by the author): the circular window widens until the ground runs across the screen, the sprout grows a little taller from it, it blinks once; then the overlay fades to the first screen (Today or onboarding).
- It never blocks: a tap anywhere skips it; it doesn't play when the app was opened by a notification tap or a link (the person goes straight to what they tapped); with reduced motion the overlay simply fades out after a short hold.
- Not on resume from the background, only on a cold start.
- Screen readers: the overlay is hidden from them; nothing is announced.
- No visible jump: the first frame equals the native image (same background, circle, size, position, colours).
- Theme: the native splash can only follow the phone's light or dark mode (it shows before any JS). The overlay matches the native splash, then fades into the theme chosen in the app (Settings → Theme) if it differs (builder's check, settled in review).

## 7. Onboarding

**When:** on first launch when the phone has no habits and onboarding hasn't been seen. Seen is a device setting (added to `DEVICE_SETTING_KEYS`, like `home.closedGroups`), so a backup restore never brings it back and never hides it. On an existing install with habits (the author's phone) it is marked seen at the first start after the update, silently. A cold start from a notification or a shared-habit link shows what was tapped instead; onboarding waits for the next ordinary launch. Replayable from a Settings row, **How Bad Habits works**, in the About card.

**Pages** (swipe or Next; dots show where you are; Skip always top right; Back on the first page goes to Today and counts as seen, rather than closing the app):
1. **Hello** — the sprout from the splash; "Small steps, every day." / "Bad Habits helps you change gradually, one small step at a time."
2. **Gradual levels** — a staircase like Detail's; "Start smaller than your goal." / "Each level asks a little more. When you've kept it up, the app raises the goal, and you choose how far you go."
3. **Gentle misses** — "Missing a day is fine." / "One miss changes nothing. Only a second in a row counts, and coming back after a miss is noticed. No red, no guilt."
4. **Your why** — "Know why it matters." / "Each habit carries your reason and an "I am someone who…" line, so the reason is always in front of you." Buttons: **Add your first habit** (opens the form; when it was replayed from Settings and habits exist, it reads **Done** instead) and **Not now** (to Today).

Copy is the builder's to polish within MASTER §7 (kind, never shaming, never promising what the app doesn't do); the meaning above is fixed. Illustrations are drawn in code from the logo and the app's own pieces (staircase, calendar ticks), in tokens, light and dark. Each page reads as one TalkBack stop plus its buttons; the dots say "Page 2 of 4". Large text scrolls within a page. Reduced motion: no slide-in or growing, pages change without animation.

Marked seen when it is finished, skipped, or left with Back. On first run onboarding is the root screen (Today replaces it when it ends), so "Add your first habit" saves into a normal Today; replayed from Settings it is pushed on top and ends back on Settings. An app killed mid-way shows it again next time.

## 8. What changes where

- `design-system/bad-habits/logo/` (master SVGs, a short README on how to regenerate), a dev-only render script and its npm script, the PNGs in `bad-habits/assets/`, `app.json` (splash image, `imageWidth`, dark splash).
- `src/ui/` or a new `src/features/brand/`: the logo drawing as a component (one source for the splash and onboarding), the animated splash overlay.
- `src/features/onboarding/` and a route in `app/`; the startup gate or the root layout decides when to show it; a Settings row.
- MASTER.md (logo, splash, onboarding sections), CLAUDE.md (where the logo lives, how to regenerate icons, onboarding's device key), the phone checklist `docs/verification/feat-brand-onboarding.md` (with a note that the icon and native splash need a new EAS build).

## 9. Left to the builder

The logo's refined geometry within §5; animation curves and timings within about a second; the render library (dev dependency, no native code in the app); how the overlay learns that the app was opened by a notification or link (the existing launch checks in `useRecapAutoOpen` and the notifications bridge show how); onboarding's layout within MASTER; tests (gate rules, device key and restore, skip/back/finish, replay, reduced motion, TalkBack labels, the overlay's skip and no-play cases, the render script's output sizes).

## 10. Open for the author

Nothing.

## 11. Addendum (2026-12-02, approved): splash in the chosen theme; animated onboarding

**Splash follows the app's Theme.** Android draws the native splash before any JS, from the night mode it knows for the app. Since Android 12 (API 31) `UiModeManager.setApplicationNightMode` stores a per-app night mode that the system splash, the status bar and system dialogs follow. A small **local Expo module** (`bad-habits/modules/app-night-mode`, Kotlin, author-approved native change, new EAS build) exposes `setAppNightMode('system' | 'light' | 'dark')` (system → `MODE_NIGHT_AUTO`, light → `NO`, dark → `YES`); JS calls it whenever `settings.theme` changes, at every start, and after a restore or Delete all. It is a no-op in Expo Go, on iOS and below API 31 (the splash keeps following the phone there). A new choice reaches the splash from the next launch. The overlay's first frame reads `useColorScheme()`, which then reports the app's mode, so the native splash and the overlay still match. Approaches: this one (picked); `AppCompatDelegate.setDefaultNightMode` (doesn't reach Android 12's system splash); JS alone (runs too late).

**Animated onboarding.** Each page animates its illustration when it becomes the current page (again on returning to it), about 0.6–0.9 s, never looping: Hello, the sprout grows out of its ground and blinks (as the splash); Levels, the steps rise one by one, the current step last; Misses, the ticks fill in, the miss stays a hollow ring, and the comeback tick pops in green; Why, the reason and identity lines appear one after the other. Title and body ease in just after the art; the current dot stretches when moving. Reanimated, no new dependency. Reduced motion: everything shown at once, as now. Screen readers are unaffected (labels unchanged).
