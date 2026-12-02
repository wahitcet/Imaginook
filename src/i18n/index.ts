import { getLocales } from 'expo-localization';

import { en } from './en';
import { tr, type TranslationKey } from './tr';

export type Lang = 'tr' | 'en';
export type { TranslationKey };

const DICTS: Record<Lang, Record<TranslationKey, string>> = { tr, en };

/** Turkish devices get Turkish; every other device language falls back to English. */
export function deviceLang(): Lang {
  return getLocales()[0]?.languageCode === 'tr' ? 'tr' : 'en';
}

export function translate(lang: Lang, key: TranslationKey, params?: Record<string, string>): string {
  let text = DICTS[lang][key];
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.split(`{${name}}`).join(value);
    }
  }
  return text;
}
