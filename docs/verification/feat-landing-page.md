# feat/landing-page: the website

How to run the phone setup: see [README.md](README.md). This branch is the site in `bad-habits-web/`, not the app, so no build or data reset is needed. Open the deployed site (https://m0liveira.github.io/bad-habits/) or run `npm run build` then `npm run preview` in `bad-habits-web/`.

Claude already checked the film in headless Chrome at 1280, 390 and 360 widths. The phone checks below are about feel: pace, smoothness and the address bar.

Run the whole list on desktop Chrome and on the Pixel, in light and dark.

## The film

- [ ] Scroll forward and back
  - **How:** scroll the whole film down and back up. There is no cut between scenes, the stairs land on the Finish shot, and nothing janks or jumps.
- [ ] Pace and smoothness (Pixel)
  - **How:** scroll with a flick and slowly. It follows your finger, with no stutter and a calm pace.
- [ ] 360-wide phone and the address bar (Pixel)
  - **How:** at 360 wide (or Display size at the largest), scroll so the address bar hides and shows. The pinned stage does not jump and no text is cut.
- [ ] Light and dark
  - **How:** switch the system theme. Colours follow it, and dark screenshots appear where light ones would clash.

## Without motion or script

- [ ] Reduced motion
  - **How:** turn on the OS setting (Pixel: Remove animations). The page is static, nothing is pinned, and every section, text and screenshot is visible.
- [ ] JavaScript off
  - **How:** disable JavaScript in the browser site settings and reload. The complete static page shows.

## Links and keyboard

- [ ] Download
  - **How:** tap Download. It downloads a file named `bad-habits.apk` (needs a release with that asset).
- [ ] GitHub links
  - **How:** the repo and releases links open the right pages.
- [ ] Tab order
  - **How:** press Tab through the page. The order follows the reading order, focus is always visible, and no hidden element takes focus.

## Quality

- [ ] Lighthouse mobile
  - **How:** in Chrome DevTools, run Lighthouse (Mobile) on the deployed site or on `npm run preview`. Performance, Accessibility, Best Practices and SEO are each 90 or more.
- [ ] Screenshots
  - **How:** look at every screenshot. None shows a status bar, and all show only mockup data.
