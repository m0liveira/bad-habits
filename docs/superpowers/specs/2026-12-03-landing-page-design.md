# Landing page: design

Date: 2026-12-03. Branch: `feat/landing-page`. Size: a project (full design).

## Intent

Bad Habits now has a public release (`v1.0.0` on GitHub, asset `bad-habits.apk`). The author wants a one-page website that does two jobs at once:

1. **For people who might install it:** show what the app is and how it feels, and let them download the APK in one tap.
2. **For the portfolio:** show that it is carefully built (an offline engine that derives everything from history, tests, CI, a design system) and link to the repository.

It must look like the app (the Calm journal look), and use scroll-driven parallax as its showcase. It lives in `bad-habits-web/` at the repo root and will be hosted on GitHub Pages.

## Goals

1. **Three scroll stories, in this order** (chosen by the author from mockups):
   - **A. The sprout grows (hero).** The logo's sprout is the hero image. As you scroll through the hero, its leaves unfold from the stem and layers of ground (paper, soft green, the clay ground of the logo) slide at different speeds. The headline, a short subline, **Download for Android** and **View on GitHub** are visible from the first paint, without scrolling.
   - **C. Climb the staircase (ideas).** A sticky staircase, styled like the app's level staircase (`Staircase` on Detail and Finish: muted green bars, the reached bar carries a dot, future bars in `primarySoft`), fills one bar per step of scroll. Each bar brings in one idea with a short paragraph: **Start small** (build up, cut down, fixed target), **Never miss twice** (forgiving miss rules), **Keep your why in view**, **Level up when you're ready** (levels and the Finish moment), **Yours, offline** (no account, no network, backups you own). When the last bar fills, it pops once (grows upward, like Finish).
   - **B. Floating phones (screens).** Real app screenshots in phone frames, at three depths, moving at different speeds as you scroll: Today, a habit's Detail with its staircase, Finish, the year recap, and dark mode. Each has a one-line caption.
2. **Built with care (portfolio section):** a short, plain list of what's under the hood (Expo / React Native, TypeScript strict, SQLite with Drizzle, a pure engine that recomputes every state from history, thousands of tests with coverage gates, CI, a token-driven design system with a contrast check), with a link to the repo and to the README.
3. **Download section and footer:** the APK button again, the version wording, how to install a downloaded APK on Android (allow installs from the browser), "Android only for now", the GitHub link, the MIT license line.
4. **Matches the app exactly:** colours, type and the logo come from the design system's own files (below), not copied by hand. Light and dark follow the visitor's system setting.
5. **Fast and accessible:** good on a mid-range Android phone and on desktop; Lighthouse ≥ 90 for Performance, Accessibility, Best Practices and SEO on mobile; every text pair meets WCAG AA (the tokens already do); keyboard reachable; real headings and link text.

## Non-goals

- iOS download (there is no iOS build to give people), app-store badges.
- A blog, docs pages, multiple pages, a language switcher (English only).
- Analytics, cookies, newsletter, contact form.
- Changing the app.
- Turning on GitHub Pages in the repo settings (the author does that when ready).

## Anti-goals

- **Scroll-jacking:** the page never takes over the scroll speed or direction. Native scrolling only; animations follow the scroll, they don't replace it.
- **Showing the author's real habits:** every screenshot comes from the mockup data, never from the author's real data.
- **Motion that hides content:** with reduced motion (or with JavaScript off), every section, text and screenshot is still there, in its final state.
- **A heavy page:** no video, no 3D library, no animation that drops frames on a phone.
- **Breaking the app's CI** or mixing the site's dependencies into the app's `package.json`.

## Constraints

- **Location:** `bad-habits-web/` at the repo root, its own `package.json` and lockfile. Run its commands there.
- **Stack (chosen by the author, option 1):** Vite, TypeScript strict, GSAP with ScrollTrigger. No UI framework (plain HTML sections and small TypeScript modules).
- **Design source of truth:** `../design-system/bad-habits/tokens.json` (colours light and dark, type sizes, spacing, radius) and `../design-system/bad-habits/logo/logo.json` / `logo.svg` (the sprout's shapes). A small build-time script turns the tokens into CSS custom properties, so the site can't drift from the app. Where this design and `MASTER.md` disagree on web specifics, this design wins; colours and type follow MASTER.
- **Fonts:** Lora (400, 400 italic, 500, 600) self-hosted from an npm font package, with `font-display: swap`; system sans for small text, like the app. No calls to Google Fonts or any other third-party host.
- **Links:**
  - Download: `https://github.com/m0liveira/bad-habits/releases/latest/download/bad-habits.apk` (always the newest release, as long as every release's APK is named `bad-habits.apk`).
  - Releases page: `https://github.com/m0liveira/bad-habits/releases/latest`.
  - Repository: `https://github.com/m0liveira/bad-habits`.
  - All three live in one config module.
- **Hosting:** a GitHub Pages project site at `https://m0liveira.github.io/bad-habits/`, so Vite's `base` is `/bad-habits/`. A workflow `.github/workflows/pages.yml` builds `bad-habits-web/` and deploys `dist/` with the official Pages actions, on pushes to `main` that touch `bad-habits-web/` or the design system (plus manual run). It does nothing until Pages is enabled with "GitHub Actions" as the source.
- **CI:** a second job in `.github/workflows/ci.yml` for the site: install, typecheck, lint, format check, tests, build. The app job is unchanged.
- **Motion rules:**
  - Animate only `transform` and `opacity`.
  - Scrub with the scroll (no timed autoplay except the staircase's one-time pop).
  - `prefers-reduced-motion: reduce` disables every ScrollTrigger: content shows in its final state, the staircase full, no pin, no pop.
  - Without JavaScript the page is complete and static.
- **Images:** screenshots as WebP (with sizes for 1× and 2×), `loading="lazy"` below the fold, explicit width and height so nothing jumps.

## Approaches

- **Chosen: Vite + TypeScript + GSAP ScrollTrigger.** It's the standard tool for pinned, scrubbed scroll scenes, and it's robust on mobile. The TypeScript, lint and CI setup matches the app repo, which serves the portfolio. Cost: a build step and one runtime dependency.
- **Dropped: plain HTML, CSS and JS without a build.** It's lighter and needs no build, but the pinned staircase would mean hand-written scroll math, which is fragile on phones, and it shows less engineering.
- **Dropped: Astro or Next.js.** They're built for many pages and content; for one page they're overhead with no payoff.

## Decided with the author

- Audience: both people who might install it and portfolio readers.
- Scroll stories A (hero), C (ideas), B (screens), in that order.
- Stack option 1 (Vite + TypeScript + GSAP).
- Folder `bad-habits-web/` at the root; GitHub Pages later.

## Calls made by Claude (open to correction)

- **Screenshots:** the author takes fresh ones on the Pixel with the mockup data loaded (Developer → Load mockup data, after saving a real backup) and puts them in `bad-habits-web/public/screens/`. Fixed spec so nothing shifts when they arrive: portrait 1080 × 2400 (the Pixel's 9:20), cropped to the app (no status bar needed), exported as WebP at 1080 and 540 wide, named `today`, `detail`, `finish`, `recap` (light) and `today-dark`. Until then the build ships drawn placeholders of the same size and names (paper cards with the screen's name) so the page works. The checklist names the shots.
- **Copy:** drafted by Claude in the app's voice (kind, never shaming, plain); the author edits it.
- **Version wording:** "Latest release" with a link to the releases page, rather than a hard-coded version number, so a new release needs no site change. No GitHub API call at runtime.
- **"Thousands of tests":** stated as a rounded number from the app's last full run (2,667 tests in 112 suites at `73e2d87`, so "2,600+"), kept in the config module next to the links.
- **No smooth-scroll library** (like Lenis): it changes how scrolling feels, which is scroll-jacking by the anti-goal.
- **Tests:** Vitest for the pure parts (token → CSS conversion, link config, the reduced-motion switch), plus the production build in CI. Visual checks happen in the author's browser and phone (a checklist in `docs/verification/feat-landing-page.md`).
- **Release naming:** the app README's release steps say to keep the asset named `bad-habits.apk`.
- **Repo README:** links to the site once it's live (left as a line to fill in).
- **SEO and sharing:** title, description, Open Graph and Twitter card image (the logo on paper, 1200 × 630 PNG rendered at build time with `@resvg/resvg-js` from `logo.json`, like the app's `brand:icons`), favicon from the logo. OG and canonical URLs are absolute, built from one `SITE_URL` (`https://m0liveira.github.io/bad-habits/`) in the config module.
- **Design files at build time:** the site's scripts read `../design-system/` relative to `bad-habits-web/`; the Pages and CI jobs check out the whole repo, and the Pages workflow also runs on changes under `design-system/`.
- **The sprout:** built inline from `logo.json`'s separate shapes (`stem`, `leafLeft`, `leafRight`, `eyeLeft`, `eyeRight`, `ground`). The leaves rotate and scale open from the stem's top (54, 62 on the 108 grid) as the hero scrolls; the logo's clay `ground` is the front layer, with two new hill layers behind it (in `primarySoft` and `track`) drawn in the same flat style. No square tile: the sprout stands on the page's paper.
- **Phones:** the staircase stays pinned on phones too, in a compact layout (staircase above, idea text below). ScrollTrigger ignores the mobile address-bar resize so the pin doesn't jump.

## Left to the builder

The exact section markup and CSS, the GSAP timeline structure and how scroll distances are tuned, the token-to-CSS script's shape, phone-frame styling, placeholder art, breakpoints, the ESLint/Prettier setup (mirroring the app's style where it applies), and the verification checklist's steps (desktop and phone, light and dark, reduced motion, JavaScript off, download link, Lighthouse).
