# feat/brand-onboarding: logo, splash and onboarding

How to run the app and set up the phone: see [README.md](README.md).

**New build needed for the icon, the native splash and the splash theme:** they are native resources and native code, so make a new development build (`npx eas-cli build --profile development --platform android`) and install it over the old one; installing over it keeps your data. Everything else on this list is a JS reload (`npx expo start --dev-client -c`).

**Protect your real data first:** before anything else, export a backup in Settings and save it **outside the app** (Files or Drive). Onboarding checks use a test install (another phone or emulator) or Settings' replay of the tour, never clearing the storage of the app that holds your habits.

## Icon

- [x] Home screen, every icon shape (pass)
  - **How:** add Bad Habits to the home screen. Long-press an empty spot → **Wallpaper & style** → **App grid / Icon shape** (on some Pixels: **Icons**) and try each shape (circle, squircle, rounded square, and the others offered). In each, both horns and both eyes show whole, the stem meets the clay ground, and the ground runs across the bottom of the icon. Nothing important is cut. Screenshot: `brand-icon-shapes.png`.
- [x] Themed icons (pass)
  - **How:** in **Wallpaper & style**, turn **Themed icons** on. The icon turns into one tinted silhouette of the sprout and the ground, with the two eyes showing as holes. Turn it off again afterwards if you prefer.
- [x] Light and dark wallpaper (pass)
  - **How:** with themed icons off, set a light wallpaper, then a dark one (and the phone's Dark theme on and off). The paper-coloured icon reads on both; with themed icons on, the silhouette reads in both.
- [x] App drawer and Settings' app list (pass)
  - **How:** swipe up to the app drawer: the same icon, sharp, nothing cut. Then Settings → **Apps** → **See all apps**: Bad Habits shows the sprout (small), still recognisable, eyes visible.

## Splash

Needs the new development build (the native splash image and its shorter fade). A **cold start** means the app was not running: swipe it away in Recents first (or Settings → Apps → Bad Habits → **Force stop**), then tap the icon.

- [x] Cold start, phone in light (pass)
  - **How:** with the phone's Dark theme off and the app's Theme on **System**, cold start. The sprout appears in its circle on paper, then (with no jump or flash between the still picture and the moving one) the circle widens until the clay ground runs across the whole screen, the sprout grows a little taller, blinks once, and everything fades into Today. About a second and a half in all. Screen recording: `brand-splash-light.mp4`.
- [x] Cold start, phone in dark (pass)
  - **How:** turn the phone's Dark theme on (quick settings tile) and cold start again. The same, on the dark background with the dark green sprout and dark clay, fading into Today in dark. Screen recording: `brand-splash-dark.mp4`.
- [x] The app's Theme set opposite to the phone (pass)
  - **How:** phone in Dark, the app's Settings → Theme on **Light**; cold start (at least once after choosing Light: the splash learns a new Theme from the next launch). With the new build the whole splash, native and animated, is light and fades into a light Today; on an old build (or below Android 12) it starts dark, like the phone, and fades into a light Today with no flash of light before the fade. Then the reverse (phone Light, app Dark). Set Theme back to System afterwards. The **Splash theme** section below checks this in detail.
  - **Also note the status bar icons** (clock, battery) in both cases: with the new build on Android 12+ they suit the splash and Today alike (dark icons on light, light icons on dark), as checked in **Splash theme** below; on an old build or below Android 12, check at least that after the fade they suit Today.
- [x] Reduced motion (pass)
  - **How:** Settings → Accessibility → Color and motion → **Remove animations** on; cold start. The sprout holds still for half a second, then fades into Today: no widening circle, no growth, no blink. Turn it off again.
- [x] A tap skips (pass)
  - **How:** cold start and tap anywhere while the circle is opening. Today shows at once, and that tap does not press anything on Today. Then cold start and tap just as it fades: the tap reaches Today (it no longer blocks).
- [x] Nothing plays from a reminder (pass)
  - **How:** set a reminder a minute ahead on a test habit, force stop the app, wait for the notification and tap it. The native splash goes straight to that habit: no sprout animation.
- [x] Nothing plays from a shared habit (pass)
  - **How:** on another phone (or a screenshot of a QR) open a habit's Share sheet and scan its QR with the Pixel's camera while Bad Habits is force-stopped. The app opens on the shared habit form with no sprout animation.
- [x] Resume plays nothing (pass)
  - **How:** after a cold start, press Home, open another app, then come back to Bad Habits from Recents (and from its icon). Today shows straight away: no splash, native or animated.
- [x] TalkBack (pass)
  - **How:** with TalkBack on, cold start. Nothing is announced for the splash; the first thing read is on Today.
- [x] iOS: a modal at launch may cut it short (pass)
  - **How:** only on an iPhone (Expo Go or a build). A full-screen modal opened at launch (the year in review, which opens by itself in its season) is drawn above the splash, so the animation can end early or not show at all. That is expected; just note it if you see it. Everything else on this list is checked on the Pixel.

## Splash theme

Needs the new development build: the app now tells Android its Theme (a small native module), so the native splash follows Settings → Theme instead of the phone. A cold start as in **Splash** above: swipe the app away in Recents (or **Force stop**), then tap the icon.

- [x] Dark on a light phone (pass)
  - **How:** phone's Dark theme off. In the app, Settings → Theme → **Dark**. Close the app fully, then cold start. From the very first frame the splash is dark (dark background, dark green sprout, dark clay), the animation plays on dark, and Today is dark: no light frame anywhere. Screen recording: `brand-splash-theme-dark.mp4`.
- [x] Light on a dark phone (pass)
  - **How:** phone's Dark theme on. Settings → Theme → **Light**. Close fully, cold start. The splash is light (paper, green sprout, clay) from the first frame through to a light Today: no dark frame. Screen recording: `brand-splash-theme-light.mp4`.
- [x] Back to Device (pass)
  - **How:** Settings → Theme → **System** (Device). Close fully and cold start with the phone in Dark: a dark splash. Turn the phone's Dark theme off (the app closed), cold start again: a light splash. The app follows the phone again, also when the phone changes while the app is open (toggle the quick settings tile with Today showing: Today switches theme).
- [x] Changing the Theme keeps what you typed (pass)
  - **How:** a Theme change is a night-mode change for Android, which must redraw the app, not restart it. (1) In Settings, switch Theme between Light, Dark and System a few times: each time Settings redraws in place, still scrolled where it was, with no restart, white flash or return to Today. (2) With Theme on **System**, open the form to add a habit and type a name and a why (don't save); pull down quick settings and toggle **Dark theme** twice: the form redraws in each theme and everything you typed is still there. Discard the draft afterwards.
- [x] Status bar icons (pass)
  - **How:** in each of the three cases above, look at the clock and battery icons during the splash and on Today: dark icons on the light splash and light Today, light icons on the dark splash and dark Today, readable throughout.
- [x] Status bar icons after a Theme change in the open app (pass)
  - **How:** with the app open on Settings, switch Theme between Light, Dark and System (with the phone in the other theme). Each time, the clock and battery icons switch at once with the app: dark icons on light, light icons on dark, never light on light or dark on dark. With the app on Light, open the year in review if one is listed (Settings → **Year in review** → **Your 2026**): its icons stay light while it shows, and close it to see them follow the app's theme again.

A Theme change reaches the native splash from the next cold start: the open app follows at once, but the still first frame of the splash shows the new Theme only once the app has been closed fully and opened again.

## When onboarding shows

A JS reload is enough. The pages themselves are checked in **Onboarding** below.

- [x] Your phone never shows it (pass)
  - **How:** on your own phone, with your habits, cold start the updated app (and again a few times, also from a reminder). It opens on Today every time, exactly as before; onboarding never appears. Nothing to do: it was marked seen silently at the first start.
- [x] A fresh install shows it once (pass)
  - **How:** on a test install (another phone or an emulator, never your own phone's app), install the build and open it from the icon. After the splash, onboarding shows, with no Today flashing first. Tap **Skip**: Today. Force stop and cold start: Today, no onboarding.
- [x] Killed mid-way shows it again (pass)
  - **How:** on the test install after clearing its storage (Settings → Apps → Bad Habits → Storage → **Clear storage**, only on the test install), open it, and while onboarding shows, swipe the app away in Recents. Open it again: onboarding shows again.
- [x] From a shared habit it waits (pass)
  - **How:** on the test install with cleared storage, scan a habit's share QR while the app is force-stopped. The shared habit form opens, not onboarding. Close the form without saving, force stop, and open from the icon: now onboarding shows.
- [x] A shared habit saved first still gets onboarding (pass)
  - **How:** on the test install with cleared storage (Settings → Apps → Bad Habits → Storage → **Clear storage**, only on the test install), scan a habit's share QR while the app is force-stopped. The shared habit form opens; **save** it. Close the app fully (swipe it away in Recents), then open it from the icon: onboarding shows, even though the phone now has a habit. Leave it (Skip): Today shows the saved habit. Force stop and cold start: Today, no onboarding.
- [x] Delete all keeps it away (pass)
  - **How:** on the test install, after onboarding was seen, add a habit, then Settings → **Delete all data**. Force stop and cold start: Today with no habits, no onboarding.
- [x] A restore does not bring it back (pass)
  - **How:** on the test install, after onboarding was seen, restore a backup from your phone (Settings → **Import backup**). Cold start: Today with the restored habits, no onboarding.
- [x] Moving phones: a restore marks it seen (pass)
  - **How:** on the test install with cleared storage, open it by scanning a shared-habit QR (so onboarding has not been seen yet) and close the form without saving. Go to Settings → **Import backup** and restore a backup from your phone. Force stop and cold start: Today with the restored habits, no onboarding.

## Onboarding

A JS reload is enough. Two ways in: **replay** on your own phone (Settings → About → **How Bad Habits works**; it never changes your data or whether onboarding was seen), or a **fresh run** on a test install (another phone or an emulator: Settings → Apps → Bad Habits → Storage → **Clear storage** on that install only, then open it from the icon). Never clear the storage of the app that holds your habits.

- [x] Each page (pass)
  - **How:** replay it. Four pages in this order: the sprout in its circle with **Small steps, every day.**; a staircase of four steps (the third green with a dot) with **Start smaller than your goal.**; a week of seven day cells, one a hollow clay ring and the next a green cell with a check, with **Missing a day is fine.**; a small card with a quote mark and two lines with **Know why it matters.** Each body reads in full under its title. **Skip** sits top right on every page; the dots and **Next** sit at the bottom. The staircase sits slightly lower than in earlier screenshots (its steps now rise inside a frame that leaves room for the dot); that is expected.
- [x] Swipe and Next (pass)
  - **How:** swipe left and right between the pages: each swipe stops on a whole page, and the longer dot moves with you. Then use **Next** from page 1 to page 4: it slides one page at a time. On page 4 there is no Next.
- [x] Skip (pass)
  - **How:** on the test install, fresh run: tap **Skip** on page 2. Today shows; force stop and cold start: Today, no onboarding. In a replay, **Skip** (on any page) goes back to Settings.
- [x] Back (pass)
  - **How:** fresh run on the test install. On page 3 press the system Back (gesture or button): page 2. Back again: page 1. Back once more: Today, not the home screen (the app stays open), and a cold start shows Today, no onboarding. In a replay, Back on page 1 returns to Settings.
- [x] Add your first habit (pass)
  - **How:** fresh run on the test install, go to page 4 and tap **Add your first habit**. The new-habit form opens. Close it without saving (Back or its close): Today, with no habits, and Back from there leaves the app. Cold start: Today, no onboarding. Repeat with a fresh run and save a habit this time: the form closes onto Today showing the new habit.
- [x] Not now (pass)
  - **How:** fresh run on the test install, page 4, **Not now**: Today. Cold start: Today, no onboarding.
- [x] Notification permission waits (pass)
  - **How:** fresh run on the test install. While onboarding shows, Android's "Allow notifications" dialog does not appear. Leave onboarding (Skip, Not now or Add your first habit): the dialog appears then, once. Allow or deny it as you like; it is not asked again on the next start.
- [x] Replay's Done (pass)
  - **How:** on your phone (with habits), replay it and go to page 4: one button, **Done**, and no Add or Not now. **Done** returns to Settings. Your habits and Today are as they were.
- [x] Light and dark (pass)
  - **How:** replay with the app's Theme on Light, then on Dark. The drawings, words, dots and buttons are all readable in both; the sprout, staircase, day cells and card take the theme's colours (no light boxes in dark).
- [x] Largest font on a small screen (pass)
  - **How:** Settings → Display → **Font size** and **Display size** both at the largest (or a 320dp-wide emulator). Replay: on each page the words can be scrolled up and down inside the page, nothing is cut off at the sides, and **Skip**, the dots and the bottom buttons stay on screen and work. At the normal font on a small phone (360×640dp) nothing needs scrolling.
- [x] TalkBack (pass)
  - **How:** TalkBack on, replay. On each page swipe right: **Skip**, then the page read as one stop (title, body, then "Page 1 of 4", also on the first page), then **Next** (or the page 4 buttons). The drawings and the dots are never a stop. After Next (double tap), TalkBack says "Page 2 of 4", and so on.
- [x] A double tap replays once (pass)
  - **How:** on your phone, Settings → About, double tap **How Bad Habits works** quickly. The tour opens once: **Skip** returns straight to Settings (not to a second copy of the tour).
- [x] Reduced motion (pass)
  - **How:** Settings → Accessibility → Color and motion → **Remove animations** on; replay and tap **Next**: the next page appears at once, with no slide. Swiping still works. Every drawing, its words and the dots are already complete when a page shows: nothing grows, rises, fills or slides, and the longer dot jumps to its page. Turn it off again.
- [x] Each page animates once when shown (pass)
  - **How:** replay it. Page 1: the sprout grows up out of its ground and blinks once. Next: the staircase's steps rise one by one, the green step with the dot last. Next: the day cells fill in from the left, the clay ring appears in its turn and stays hollow, and the green check cell pops in last. Next: the two lines in the card slide in one after the other. On each page the title and body fade in just after the drawing starts, everything is still within about a second, nothing loops, and the words never jump or reflow. The longer dot slides to the new page, stretching a little on the way.
- [x] Again on swiping back (pass)
  - **How:** replay it, go to page 3, then swipe back to page 2: while you drag, page 2 shows an empty space where its staircase goes (not a finished one that then vanishes); when the swipe settles the steps rise again. Same with **Back**. Then swipe forward to page 3: its week fills in again.
- [x] Fast swipes (pass)
  - **How:** replay it and swipe quickly back and forth across all four pages, then tap **Next** several times fast. Each page you stop on plays its drawing from the start and ends complete; no drawing is left half drawn, flickers, or keeps playing on a page you have left. A page you leave with **Next** or **Back**, even mid-animation, finishes quickly and stays complete while it slides away; never half drawn. Swipe forward, then at once drag back a little: the page you left shows empty (its start), never complete-then-vanishing.
