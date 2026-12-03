/** How far the page scrolls before the top bar shows its hairline. */
export const SCROLLED_AT = 8;

/**
 * Marks the top bar `.is-scrolled` once the page has scrolled. This is state, not motion: it runs
 * whatever the motion setting (the fade itself is gated in CSS). Returns a function that stops it.
 */
export function watchTopbar(root: Document): () => void {
  const bar = root.querySelector('.topbar');
  const win = root.defaultView;
  if (!bar || !win) return () => {};
  let frame = 0;
  const update = () => {
    frame = 0;
    bar.classList.toggle('is-scrolled', win.scrollY > SCROLLED_AT);
  };
  const onScroll = () => {
    if (!frame) frame = win.requestAnimationFrame(update);
  };
  update();
  win.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    win.removeEventListener('scroll', onScroll);
    if (frame) win.cancelAnimationFrame(frame);
    bar.classList.remove('is-scrolled');
  };
}
