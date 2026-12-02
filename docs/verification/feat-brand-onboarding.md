# feat/brand-onboarding: logo, splash and onboarding

How to run the app and set up the phone: see [README.md](README.md).

**New build needed for the icon and the native splash:** they are native resources, so make a new development build (`npx eas-cli build --profile development --platform android`) and install it over the old one; installing over it keeps your data. Everything else on this list is a JS reload (`npx expo start --dev-client -c`).

**Protect your real data first:** before anything else, export a backup in Settings and save it **outside the app** (Files or Drive). Onboarding checks use a test install (another phone or emulator) or Settings' replay of the tour, never clearing the storage of the app that holds your habits.

## Icon

- [ ] Home screen, every icon shape
  - **How:** add Bad Habits to the home screen. Long-press an empty spot → **Wallpaper & style** → **App grid / Icon shape** (on some Pixels: **Icons**) and try each shape (circle, squircle, rounded square, and the others offered). In each, both horns and both eyes show whole, the stem meets the clay ground, and the ground runs across the bottom of the icon. Nothing important is cut. Screenshot: `brand-icon-shapes.png`.
- [ ] Themed icons
  - **How:** in **Wallpaper & style**, turn **Themed icons** on. The icon turns into one tinted silhouette of the sprout and the ground, with the two eyes showing as holes. Turn it off again afterwards if you prefer.
- [ ] Light and dark wallpaper
  - **How:** with themed icons off, set a light wallpaper, then a dark one (and the phone's Dark theme on and off). The paper-coloured icon reads on both; with themed icons on, the silhouette reads in both.
- [ ] App drawer and Settings' app list
  - **How:** swipe up to the app drawer: the same icon, sharp, nothing cut. Then Settings → **Apps** → **See all apps**: Bad Habits shows the sprout (small), still recognisable, eyes visible.
