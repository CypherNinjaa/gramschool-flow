import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enTranslation from '../locales/en/translation.json';
import hiTranslation from '../locales/hi/translation.json';
import type { Language } from '../types/domain';

export const LANG_STORAGE_KEY = 'gs_preferred_language';

export function getStoredLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'hi') {
      return saved;
    }
  } catch {
    // Ignore storage read errors in restricted modes
  }
  return 'hi';
}

export function applyDocumentLanguage(lang: Language) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

const initialLanguage = getStoredLanguage();
applyDocumentLanguage(initialLanguage);

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: enTranslation },
    hi: { translation: hiTranslation },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  const normalized: Language = lng === 'en' ? 'en' : 'hi';
  applyDocumentLanguage(normalized);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage write errors
  }
});

export default i18n;
