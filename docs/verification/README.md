# Device verification

Checks that need the author's phone, one file per branch. Write pass or fail next to each item, and save screenshots to `docs/screenshots/` (git-ignored) using the names given. Each item has a **How** note with the steps.

Android menu names below are from a Pixel. If a path differs on your Android version, search for the last word in the Settings search bar.

## Checklists by branch

| Branch | Checklist |
|---|---|
| `feat/phase-1` (phase 1 and the UI polish round) | [feat-phase-1.md](feat-phase-1.md) |
| `feat/units-everywhere` | [feat-units-everywhere.md](feat-units-everywhere.md) |
| `feat/backup-and-sharing` | [feat-backup-and-sharing.md](feat-backup-and-sharing.md) |
| `feat/annual-recap` | [feat-annual-recap.md](feat-annual-recap.md) |
| `feat/polish-fixes` | [feat-polish-fixes.md](feat-polish-fixes.md) |
| `feat/polish-form` | [feat-polish-form.md](feat-polish-form.md) |
| `feat/polish-today` | [feat-polish-today.md](feat-polish-today.md) |
| `feat/polish-detail` | [feat-polish-detail.md](feat-polish-detail.md) |
| `feat/polish-settings` | [feat-polish-settings.md](feat-polish-settings.md) |
| `feat/brand-onboarding` | [feat-brand-onboarding.md](feat-brand-onboarding.md) |
| `feat/motion-polish` | [feat-motion-polish.md](feat-motion-polish.md) |
| `fix/pre-apk` | [fix-pre-apk.md](fix-pre-apk.md) |
| `feat/landing-page` (the website) | [feat-landing-page.md](feat-landing-page.md) |

A new feature branch adds its own `docs/verification/<branch-name>.md` (slashes become dashes) and a row here; it does not edit another branch's checklist.

Older checklists name seed buttons in the Developer gallery. They are now **Load mockup data (replaces your data)**: **Practice guitar** replaces the habit that just levelled up, **Push-ups** the one that just finished, and **Read** and **Coffee** the past year's.

Other notes: [notes.md](notes.md) (the author's UI notes from the first device run).

## How to run

From `bad-habits/`:

1. Log in once: `npx eas-cli login`.
2. Development build (needed for notification actions and the developer gallery): `npx eas-cli build --profile development --platform android`, install it on the Pixel, then `npx expo start --dev-client -c` and open the app. The phone and PC must be on the same Wi-Fi.
3. Preview APK (the release-like check, runs without the PC): `npx eas-cli build --profile preview --platform android`, install the APK.
4. iOS: `npm start` and open the project in Expo Go on an iPhone. Confirm Home renders without errors (spec section 3). No iOS EAS build is needed in phase 1.
5. Test in both light and dark themes. Switch with the app's **Settings → Theme** (Light / Dark), or set Theme to System and use the phone's **Dark theme** quick-settings tile.

**Development build vs. preview APK.** The development build loads its code from your PC over Wi-Fi, so:
- **Offline / airplane mode:** with the dev build, turn on airplane mode and then turn **Wi-Fi back on** (the dev server still needs Wi-Fi). The full offline check belongs to the preview APK, with airplane mode fully on.
- **Killed-app notification action (22b):** a pass on the dev build is good evidence, but repeat it on the preview APK before trusting it.
- The **Developer gallery** (Settings, last button) exists only in the development build. The preview APK doesn't show it.

**Phone setup to do once before the accessibility checks:**
- **TalkBack shortcut (do this first):** Settings → Accessibility → TalkBack → **TalkBack shortcut** → on, set to "Hold volume keys". Then holding both volume keys for 3 seconds turns TalkBack on or off. Without the shortcut, TalkBack is hard to turn off.
- **Remove animations:** Settings → Accessibility → Color and motion → **Remove animations**.
- **Font size:** Settings → Display → **Display size and text** → Font size slider. The notches are 85%, **100%** (default), 115%, **130%**, 150%, 180%, 200%. "1.3x" is two notches above the default. "Largest" is the last notch.
- **Display size** (the same screen, second slider) makes everything bigger. At the largest setting the screen is about 320dp wide (used in "Final review fixes").

**Start from empty data** (for the first-launch check): Settings → Apps → Bad Habits → Storage and cache → **Clear storage**, then open the app.

**Useful TalkBack gestures:** swipe right/left = next/previous item, double tap = activate, two-finger swipe = scroll, swipe down then left = back.
