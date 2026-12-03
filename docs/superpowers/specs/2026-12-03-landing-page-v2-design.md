# Landing page v2: product page redesign

Date: 2026-12-03. Branch: `feat/landing-page` (continues it; nothing merged yet). Size: a project (full design). Replaces the "film" parts of `2026-12-03-landing-page-design.md`; everything that design settled and this one doesn't change still holds (folder, stack, base path, links, tokens from the design system, screenshots pipeline, CI job, Pages workflow).

## Intent

The author reviewed the first version and said it reads like a portfolio show-off, and the scroll storyline and animations "feel off". They want it to **look like a product page**: something that sells the app to a person who might install it, with a premium feel. It's still the author's portfolio piece, but the engineering now sits quietly in the footer, not in the story.

From the mockups (`premium-directions.html`) the author chose **direction B, "Calm editorial"**: big serif headlines, generous space, the app shown in real phone frames, one feature per band, and small reveals as each part arrives. They also asked for **light mode only**, the tab title **"Bad Habits"**, and a **live download count** from the GitHub releases, **hidden below 100**.

## Goals

1. **Product page structure**, top to bottom:
   - **Top bar** (sticky): the logo (the sprout) and "Bad Habits" in Lora; links to How it works, Features, FAQ, GitHub; a **Download** button. After a little scroll it gains a hairline bottom border and a translucent paper background.
   - **Hero**, centred:
     - an eyebrow line ("A habit app for real life");
     - a large Lora headline ("Small steps. Lasting change.");
     - a one-line subline;
     - **Download for Android** (primary) and **View on GitHub** (secondary);
     - a small meta line: "Free · Android · No account", plus "· 1,234 downloads" when the count is shown (Goal 4).
     - Below, three phones (Detail, Today in front, Finish) fanned out like the mockup.
   - **Feature bands**, alternating screenshot left and right on desktop, stacked on phones. Each has an eyebrow, a Lora headline and two lines of text:
     - **Levels** (Finish screenshot): "You don't need willpower. You need a smaller first step."
     - **Today** (Today screenshot): one calm list, quick logging.
     - **Your why** (Detail screenshot): the reason you started stays on the habit's page.
     - **Level up** (Level up screenshot): you choose when to climb.
     - **Your year** (recap screenshot): a recap of every day you showed up.
   - **Feature cards**, a row of small cards: Never miss twice, Reminders, Backups you own, Share a habit, Offline and private.
   - **How it works**: three steps (Pick a habit → Start small → Level up when you're ready).
   - **FAQ**, as native `<details>` items:
     - Is it free?
     - Do I need an account?
     - Is there an iPhone version?
     - Where is my data?
     - How do I install an APK?
   - **Closing download band**: a headline, the Download button, "Latest release" and the install steps.
   - **Footer**: the logo; GitHub, Latest release, "Built in the open" (the README), MIT license.
2. **Premium feel**, applied everywhere:
   - generous whitespace, with a content width around 1120 px;
   - a larger web type scale for headlines (hero about 64–72 px on desktop, about 40 px on phones), Lora for headlines and the system sans for text, as in MASTER;
   - real phone frames: dark bezel, rounded corners, and a soft layered shadow (the "lift" used for floating surfaces);
   - consistent vertical rhythm between sections;
   - no clutter, and no made-up numbers.
3. **Motion: short, once and purposeful.** Every animation runs once as its part arrives and never holds the page.
   - **Hero, on load:** the side phones fan out from behind the front phone (about 0.8 s, ease-out) and the text fades up just before them.
   - **Hero, while scrolling:** the side phones drift apart slightly. This is the only scroll-scrubbed motion, small and subtle.
   - **Feature bands:** the screenshot rises 24 px and fades in, and the text follows. About 0.6 s, once.
   - **Feature cards and steps:** each appears with a 60 ms stagger.
   - **Buttons:** a small press feedback.
   - **Top bar:** the border and background fade in after the first scroll.
   - Only `transform` and `opacity` are animated, with one easing family.
   - **Reduced motion:** no animation; everything is in its final state.
   - **Without JS:** the page is complete and visible. The reveal-start styles are added only by JS.
4. **Live download count** (author's choice, option 1):
   - The browser requests `https://api.github.com/repos/m0liveira/bad-habits/releases?per_page=100` and sums `download_count` over every asset named `bad-habits.apk`, across all releases.
   - It is shown only when the total is **≥ 100**, formatted in English ("1,234 downloads"), in the hero meta line and the closing band.
   - It is hidden while loading and on any failure: an error, the rate limit (60 per hour per IP), or a slow answer (timeout about 4 s). Nothing shifts when it appears.
   - The result is cached in `sessionStorage` for about 10 minutes, so moving around the site doesn't ask again.
5. **Light mode only:**
   - the colour variables are generated from `tokens.json` light values only;
   - `<meta name="color-scheme" content="light">` and one `theme-color` (`bg`);
   - no `prefers-color-scheme: dark` anywhere;
   - the dark screenshots are no longer used or shipped.
6. **Tab title** exactly `Bad Habits`.

## Non-goals

Dark mode. An iOS download. Analytics, cookies or a newsletter. Testimonials or reviews (none exist, and none are made up). A blog or other pages. Languages other than English. Changing the app.

## Anti-goals

- **Long or pinned scroll sequences:** no scroll-jacking, no smooth-scroll library, no section that holds the scroll.
- **Motion that gets in the way:** nothing delays reading, loops, or plays again on every scroll back.
- **Invented facts:** no fake numbers, no app size we don't measure, no store badges.
- **A count that blocks or breaks the page:** the download count is never on the critical path.
- **The portfolio voice:** the page doesn't talk about the code, except the footer link.
- **Screenshots with real user data:** the screenshots stay mockup data only.

## Constraints

- **Kept from v1:**
  - Vite + TypeScript strict + Vitest + ESLint + Prettier in `bad-habits-web/`;
  - base `/bad-habits/`, and the links in `src/config.ts`;
  - the tokens script, the screenshot crop pipeline, the logo-derived sprout, favicon and OG image;
  - the CI `web` job and `pages.yml`;
  - self-hosted Lora;
  - no other third-party runtime requests than the one GitHub API call in Goal 4.
- **GSAP stays** for the hero fan and the reveals (ScrollTrigger with `once: true` for the reveals, a scrubbed trigger only for the hero drift). The v1 film code (`src/film/`), its CSS and its DOM hooks are removed.
- **Design system:**
  - colours, spacing and radius from the tokens, and MASTER's rules: buttons use the `md` radius (14) and are never pills, and state is never shown by colour alone;
  - web-only sizes (hero type, phone widths) are defined once as CSS variables in the site, not scattered;
  - the floating "lift" shadow goes on phone frames only.
- **Accessibility:**
  - one `h1`, sections with headings, link text that says where it goes;
  - visible focus rings, keyboard-friendly FAQ (native `<details>`);
  - every decorative element `aria-hidden`;
  - the count is plain text, not a live region.
- **Lighthouse on mobile ≥ 90** for all four categories, and **WCAG AA**.

## Approaches

- **Chosen: direction B, "Calm editorial"** (by the author, from side-by-side mockups). It reads as a product page, shows the app in large frames and keeps the Calm journal look.
- **Dropped: direction A, "The phone that stays"** (a pinned phone whose screen changes with the features). It's the classic product-page pattern, but it's another pinned sequence, and those felt off in v1.
- **Dropped: keeping the v1 film and polishing it.** The author's issue was the storyline itself, not only its tuning.
- **Download count: option 1, a live browser request** (by the author).
  - Dropped: a count baked in at publish time (a day stale).
  - Dropped: a shields.io badge (third party, and it looks like a badge).
  - Threshold 100, also by the author.

## Decided with the author

Direction B; light mode only; the tab title "Bad Habits"; the live download count, hidden below 100; the page should read as a product page, not a portfolio.

## Calls made by Claude (open to correction)

- **Copy:** drafted in the app's voice (kind, plain, never shaming); the author edits it. The headline is "Small steps. Lasting change.", from the mockup.
- **Link previews:** `og:title` keeps a tagline ("Bad Habits: small steps, lasting change"). Only the tab title is plain.
- **Count total:** sums every release's `bad-habits.apk`, not just the latest release.
- **Engineering in the footer:** "Built in the open" links to the README, and "Built with care" is removed from the page.
- **Bands and screenshots:**
  - Levels → `finish`, Today → `today-light`, Your why → `detail`, Level up → `level-up`, Your year → `recap-1`.
  - The hero uses `detail`, `today-light` and `finish`.
  - `today-dark` and `detail-dark` are dropped from the screenshot set.
- **FAQ answers:**
  - Free and open source; no account.
  - Android now, iPhone not yet.
  - Data stays on the phone; backups are files you save.
  - Installing an APK uses the existing three steps.

- **Screenshots:** the existing crops (status bar and home indicator removed, 640 and 1280 px wide WebP from 1280 × 2856 sources) are used as they are, for every band and the hero. The phone frame (dark bezel, rounded corners, shadow) is drawn in CSS around the image, not baked into it.
- **The APK's name:** every release keeps the asset name `bad-habits.apk` (the README's release step says so). The count matches that exact name.
- **The test count:** `TEST_COUNT_TEXT` and its test go, with the "Built with care" section.
- **Download buttons:** the top bar's Download and every other Download button link straight to the APK. In-page links (How it works, Features, FAQ) scroll to their sections, with `scroll-margin` for the sticky bar.
- **Without JS:** the count's element is empty and hidden, so no placeholder text shows. The rest of the meta line stands on its own.
- **Fonts:** Lora stays `font-display: swap`, and the headline weight (600, latin) is preloaded so the hero headline doesn't wait on the font.

## Left to the builder

Exact markup, the CSS and its breakpoints, the phone frame details, GSAP timings within the stated ranges, the count module's shape and tests (pure helpers for summing, threshold and formatting, plus a stubbed `fetch`), the updated page tests and the updated phone checklist `docs/verification/feat-landing-page.md`.
