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

## Splash

Needs the new development build (the native splash image and its shorter fade). A **cold start** means the app was not running: swipe it away in Recents first (or Settings → Apps → Bad Habits → **Force stop**), then tap the icon.

- [ ] Cold start, phone in light
  - **How:** with the phone's Dark theme off and the app's Theme on **System**, cold start. The sprout appears in its circle on paper, then (with no jump or flash between the still picture and the moving one) the circle widens until the clay ground runs across the whole screen, the sprout grows a little taller, blinks once, and everything fades into Today. About a second and a half in all. Screen recording: `brand-splash-light.mp4`.
- [ ] Cold start, phone in dark
  - **How:** turn the phone's Dark theme on (quick settings tile) and cold start again. The same, on the dark background with the dark green sprout and dark clay, fading into Today in dark. Screen recording: `brand-splash-dark.mp4`.
- [ ] The app's Theme set opposite to the phone
  - **How:** phone in Dark, the app's Settings → Theme on **Light**; cold start. The splash starts dark (it follows the phone, like the native splash), plays, and fades into a light Today with no flash of light before the fade. Then the reverse (phone Light, app Dark). Set Theme back to System afterwards.
- [ ] Reduced motion
  - **How:** Settings → Accessibility → Color and motion → **Remove animations** on; cold start. The sprout holds still for half a second, then fades into Today: no widening circle, no growth, no blink. Turn it off again.
- [ ] A tap skips
  - **How:** cold start and tap anywhere while the circle is opening. Today shows at once, and that tap does not press anything on Today. Then cold start and tap just as it fades: the tap reaches Today (it no longer blocks).
- [ ] Nothing plays from a reminder
  - **How:** set a reminder a minute ahead on a test habit, force stop the app, wait for the notification and tap it. The native splash goes straight to that habit: no sprout animation.
- [ ] Nothing plays from a shared habit
  - **How:** on another phone (or a screenshot of a QR) open a habit's Share sheet and scan its QR with the Pixel's camera while Bad Habits is force-stopped. The app opens on the shared habit form with no sprout animation.
- [ ] Resume plays nothing
  - **How:** after a cold start, press Home, open another app, then come back to Bad Habits from Recents (and from its icon). Today shows straight away: no splash, native or animated.
- [ ] TalkBack
  - **How:** with TalkBack on, cold start. Nothing is announced for the splash; the first thing read is on Today.

## When onboarding shows

A JS reload is enough. The onboarding screen is still a placeholder here (a title and **Continue**); its pages come in a later step.

- [ ] Your phone never shows it
  - **How:** on your own phone, with your habits, cold start the updated app (and again a few times, also from a reminder). It opens on Today every time, exactly as before; onboarding never appears. Nothing to do: it was marked seen silently at the first start.
- [ ] A fresh install shows it once
  - **How:** on a test install (another phone or an emulator, never your own phone's app), install the build and open it from the icon. After the splash, onboarding shows, with no Today flashing first; the system Back gesture does not reveal Today under it. Tap **Continue**: Today. Force stop and cold start: Today, no onboarding.
- [ ] Killed mid-way shows it again
  - **How:** on the test install after clearing its storage (Settings → Apps → Bad Habits → Storage → **Clear storage**, only on the test install), open it, and while onboarding shows, swipe the app away in Recents. Open it again: onboarding shows again.
- [ ] From a shared habit it waits
  - **How:** on the test install with cleared storage, scan a habit's share QR while the app is force-stopped. The shared habit form opens, not onboarding. Cancel, force stop, and open from the icon: now onboarding shows.
- [ ] Delete all keeps it away
  - **How:** on the test install, after onboarding was seen, add a habit, then Settings → **Delete all data**. Force stop and cold start: Today with no habits, no onboarding.
- [ ] A restore does not bring it back
  - **How:** on the test install, after onboarding was seen, restore a backup from your phone (Settings → **Import backup**). Cold start: Today with the restored habits, no onboarding.
