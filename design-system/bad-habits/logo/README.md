# The Bad Habits logo

A sprout with horns growing out of clay ground (design: `docs/superpowers/specs/2026-12-02-brand-and-onboarding-design.md` §5; look and rules: `../MASTER.md` §7a).

## Files

| File | What it is |
|---|---|
| `logo.json` | **The master.** The shapes in draw order on the 108-unit adaptive icon grid. Each has an `id`, its path `d`, a `fill` (a token name: `bg`, `primary`, `miss`, or `eye`, which is `bg`) and a `layer` (`background`, `sprout`, `eyes`, `ground`). |
| `logo.svg` | The full icon on paper (light colours). |
| `logo-foreground.svg` | Sprout and ground on transparent (the adaptive icon's foreground). |
| `logo-monochrome.svg` | One white silhouette with the eyes cut out (Android 13 themed icons). |
| `splash.svg`, `splash-dark.svg` | The native splash image: units 18 to 90 cut to a circle, light and dark colours. |

The SVGs are generated: don't edit them by hand.

## Changing the logo

1. Edit `logo.json`. Keep every number whole (edges on whole units), the leaves and eyes inside a circle of radius 33 around (54, 54), the ground's top between 21 and 87, and the ground after the stem so it covers the stem's foot. Colours change in `../tokens.json`, never here.
2. In `bad-habits/`, run `npm run brand:icons`. It reads `logo.json` and `tokens.json` and writes the SVGs here and these PNGs to `bad-habits/assets/`:
   - `icon.png` 1024 (iOS and legacy Android; the launcher's 72-unit window),
   - `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png` 432 (the 108 grid at 4x),
   - `splash-icon.png`, `splash-icon-dark.png` 768 (`imageWidth` 192dp at 4x),
   - `favicon.png` 48.
3. Run `npx jest src/features/brand scripts` (shapes inside the safe zone, the files and their sizes, same bytes twice).
4. Commit `logo.json`, the SVGs and the PNGs together. The launcher icon and the native splash only change on the phone with a new EAS build.
