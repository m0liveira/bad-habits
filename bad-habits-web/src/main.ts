import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/page.css';
import { loadDownloadCount, showDownloadCount } from './downloads';
import { initSections } from './sections';

initSections();

// Never on the critical path: the page is complete without it, and it never rejects.
void loadDownloadCount()
  .then((text) => showDownloadCount(document, text))
  .catch(() => {});
