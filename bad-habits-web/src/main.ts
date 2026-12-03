import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/page.css';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { loadDownloadCount, showDownloadCount } from './downloads';
import { startMotion, type MotionHandle } from './motion';
import { initSections } from './sections';
import { watchTopbar } from './topbar';

initSections();
watchTopbar(document);

// Motion follows the reduced-motion setting, even when it changes while the page is open.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let motion: MotionHandle | null = null;
const restartMotion = () => {
  motion?.kill();
  motion = startMotion(document, { reduced: reducedMotion.matches });
};
restartMotion();
reducedMotion.addEventListener('change', restartMotion);
// The headline font changes the layout, so measure the triggers again once it's in.
void document.fonts.ready.then(() => ScrollTrigger.refresh());

// Never on the critical path: the page is complete without it, and it never rejects.
void loadDownloadCount()
  .then((text) => showDownloadCount(document, text))
  .catch(() => {});
