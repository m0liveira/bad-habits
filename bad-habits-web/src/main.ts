import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/page.css';
import { startFilm, type FilmHandle } from './film';
import { initSections } from './sections';

initSections();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let film: FilmHandle | null = startFilm(document, { reduced: reducedMotion.matches });

reducedMotion.addEventListener('change', () => {
  film?.kill();
  film = startFilm(document, { reduced: reducedMotion.matches });
});
