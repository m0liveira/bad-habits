import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';

/** Sets up i18next once; calling it again is a no-op. */
let initialized = false;

export function initI18n(): void {
  if (initialized) return;
  initialized = true;
  // eslint-disable-next-line import/no-named-as-default-member
  void i18next.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
}

export { en };
