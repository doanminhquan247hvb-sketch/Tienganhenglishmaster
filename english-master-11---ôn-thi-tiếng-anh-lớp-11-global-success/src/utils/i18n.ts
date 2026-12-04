import { useState, useEffect, useCallback } from 'react';

export type UiLanguage = 'vi' | 'en';

const UI_LANGUAGE_STORAGE_KEY = 'em_ui_language_v1';
const UI_LANGUAGE_EVENT = 'em_ui_language_changed';

export function getStoredUiLanguage(): UiLanguage {
  try {
    const raw = localStorage.getItem(UI_LANGUAGE_STORAGE_KEY);
    if (raw === 'en' || raw === 'vi') return raw;
  } catch {
    // ignore storage errors
  }
  return 'vi';
}

export function saveUiLanguage(lang: UiLanguage): void {
  try {
    localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
    window.dispatchEvent(new CustomEvent<UiLanguage>(UI_LANGUAGE_EVENT, { detail: lang }));
  } catch {
    // ignore storage errors
  }
}

export function useUiLanguage() {
  const [lang, setLangState] = useState<UiLanguage>(() => getStoredUiLanguage());

  useEffect(() => {
    const onChanged = (e: Event) => {
      const detail = (e as CustomEvent<UiLanguage>).detail;
      if (detail === 'vi' || detail === 'en') {
        setLangState(detail);
      } else {
        setLangState(getStoredUiLanguage());
      }
    };
    window.addEventListener(UI_LANGUAGE_EVENT, onChanged);
    return () => window.removeEventListener(UI_LANGUAGE_EVENT, onChanged);
  }, []);

  const setLanguage = useCallback((next: UiLanguage) => {
    setLangState(next);
    saveUiLanguage(next);
  }, []);

  const t = useCallback(
    (viText: string, enText: string) => (lang === 'en' ? enText : viText),
    [lang]
  );

  return { lang, setLanguage, t };
}
