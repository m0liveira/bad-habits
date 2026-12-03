# feat/landing-page: the website

How to run the phone setup: see [README.md](README.md). This branch is the site in `bad-habits-web/`, not the app, so no build or data reset is needed. Open the deployed site (https://m0liveira.github.io/bad-habits/) or, from `bad-habits-web/`, run `npm run build` then `npm run preview` and open http://localhost:4173/bad-habits/.

Run the list on desktop Chrome (a laptop browser) and on the Pixel. The site is light only, so there is no dark pass.

## Setup

- [ ] 1. Build and serve
  - **How:** in `bad-habits-web/`, run `npm run build`, then `npm run preview`.
  - **See:** the build ends green and http://localhost:4173/bad-habits/ opens the page.

## The page

- [ ] 2. Page structure
  - **How:** scroll from top to bottom.
  - **See:** top bar, hero with three phones, five feature bands, a row of five cards, three steps, five FAQ items, the closing download band and the footer. One screenshot per band, all mockup data and none with a status bar.
- [ ] 3. Tab title
  - **How:** look at the browser tab.
  - **See:** `Bad Habits`.
- [ ] 4. Light only
  - **How:** set the OS to dark mode and reload.
  - **See:** the page is still the light paper look, on desktop and on the Pixel.

## Motion

- [ ] 5. Hero entrance
  - **How:** reload with the top of the page in view.
  - **See:** the text fades up first, then the two side phones fan out from behind the front one. It plays once, in about 1.2 seconds, and you can scroll straight away: the page is never held up and the text is readable as soon as it appears.
- [ ] 6. Hero drift
  - **How:** scroll down slowly past the hero.
  - **See:** the side phones drift slightly apart and down. It is small and nothing else is scroll-driven.
- [ ] 7. Reveals play once
  - **How:** scroll down. Each band's screenshot rises and fades in, and its text follows. The cards and the steps appear one after another. Then scroll back up and down again.
  - **See:** each part animates once as it arrives and does not replay on the way back.
- [ ] 8. Reduced motion
  - **How:** turn on the OS setting (Android: Settings → Accessibility → Remove animations; Windows: Settings → Accessibility → Visual effects → Animation effects off) and reload.
  - **See:** nothing animates and every part is already visible.
- [ ] 9. JavaScript off
  - **How:** disable JavaScript in the browser site settings and reload.
  - **See:** the complete page shows, nothing is hidden, and no count text appears.
- [ ] 10. No hero flash on a slow network
  - **How:** in DevTools, Network: turn on Disable cache, set Slow 4G, and reload.
  - **See:** the hero never shows and then blanks before it animates in.
- [ ] 11. Top bar hairline
  - **How:** scroll a little, then back to the top. Repeat with reduced motion on.
  - **See:** a thin hairline appears under the top bar after scrolling and goes at the top, with or without reduced motion. The bar's translucent paper background is there the whole time.

## Navigation

- [ ] 12. Narrow phones
  - **How:** open it on the Pixel, or narrow the window below 760 px.
  - **See:** the How it works, Features, FAQ and GitHub links are hidden and the Download button stays. Nothing scrolls sideways.
- [ ] 13. In-page links
  - **How:** on desktop, click How it works, Features and FAQ in the top bar.
  - **See:** each scrolls to its section with the heading in view, not under the top bar.
- [ ] 14. Download
  - **How:** tap every Download button (top bar, hero, closing band). It needs a release with that asset.
  - **See:** each downloads a file named `bad-habits.apk`.
- [ ] 15. GitHub links
  - **How:** open GitHub, Latest release, Built in the open and MIT license.
  - **See:** each opens the right page.
- [ ] 16. Keyboard and FAQ
  - **How:** press Tab through the page, and open and close each FAQ item with Enter or Space.
  - **See:** the order follows the reading order, focus is always visible, no hidden element takes focus, and each FAQ item opens and closes.

## The download count

- [ ] 17. Hidden below 100
  - **How:** load the page with the real data (below 100 downloads today).
  - **See:** no count in the hero or the closing band, and no gap where it would be.
- [ ] 18. Shown at 100 and above (laptop)
  - **How:** open DevTools, Console, run `sessionStorage.setItem('bh.downloads', JSON.stringify({ total: 1234, at: Date.now() }))` and reload. Run it in the same tab as the page (sessionStorage is per tab; a command run in another tab or window has no effect). The page uses this cached value for 10 minutes instead of asking GitHub.
  - **See:** `1,234 downloads` shows centred under the meta line in the hero and in the closing band, and nothing else on the page moves when it appears.
- [ ] 18b. Hidden again below 100
  - **How:** run the same command with `total: 99` and reload, then `total: 100` and reload.
  - **See:** 99 shows no count, and 100 shows `100 downloads`.
- [ ] 18c. Back to the real count
  - **How:** run `sessionStorage.removeItem('bh.downloads')` and reload.
  - **See:** the page asks GitHub again and shows what the real data gives (no count below 100).
- [ ] 19. Offline or blocked
  - **How:** clear `bh.downloads`, then go offline in DevTools (or block the request) and reload.
  - **See:** no count, and the rest of the page is intact.

## Quality

- [ ] 20. Lighthouse mobile
  - **How:** in Chrome DevTools, run Lighthouse (Mobile) on the deployed site or on `npm run preview`.
  - **See:** Performance, Accessibility, Best Practices and SEO are each 90 or more.
- [ ] 21. CI and Pages
  - **How:** check the `web` job in the CI run, and the Pages workflow after a merge to `main`.
  - **See:** both are green and the site is live at https://m0liveira.github.io/bad-habits/.
