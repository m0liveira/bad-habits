# Phase 1 device verification checklist

Run on the author's Google Pixel (Expo Go / EAS internal APK). Status of every item is pending author.

## Milestone 0: Scaffold

- [ ] Placeholder screen renders in Expo Go on the Pixel with no red box — pending author

## Milestone 3: Theme

- [ ] Lora headings and the italic "why" text render with no fallback-font flash on launch — pending author
- [ ] Light and dark themes are both readable (text, borders, primary buttons) — pending author

## Milestone 3: UI primitives (open `badhabits:///dev/gallery`, Expo Go, dev build)

Take screenshots into `docs/screenshots/m3-gallery-light.png` and `m3-gallery-dark.png`. In light and dark:

- [ ] Paper background (not pure white or black) — pending author
- [ ] Cards show a hairline border with no shadow — pending author
- [ ] Progress bar is 8dp tall and pill-shaped, with the pace tick visible — pending author
- [ ] Amber is shown for the "behind" bar — pending author
- [ ] Quick-log button is a 48dp circle with a ripple on press and a light haptic — pending author
- [ ] Segmented read-only state shows the lock and the caption — pending author
- [ ] Sheet has rounded top corners and sits above the gesture bar — pending author
- [ ] With Android "Remove animations" on, the button and bar jump to their final state — pending author
- [ ] With the largest font size, nothing clips — pending author

## Task 14: App shell (Expo Go, dev build)

- [ ] Cold start shows the splash, then the tabs, with no flash of a fallback font — pending author
- [ ] Tab bar (Habits, Completed, Settings) sits above the gesture bar — pending author
- [ ] Switching system dark mode recolors the tab bar and screens immediately — pending author
- [ ] Migrations apply on first launch (fresh install opens without an error screen) — pending author
