// =============================================================================
// i18n Setup — vue-i18n configuration.
// Locales: EN (default), ID, AR, plus KO, JA, ZH (Simplified), ZH-TW (Traditional).
// =============================================================================

import { createI18n } from 'vue-i18n'
import en from './locales/en'
import enGB from './locales/en-GB'
import id from './locales/id'
import ar from './locales/ar'
import ko from './locales/ko'
import ja from './locales/ja'
import zh from './locales/zh'
import zhTW from './locales/zh-TW'
import de from './locales/de'
import ru from './locales/ru'

export type AppLocale = 'en' | 'en-GB' | 'ar' | 'id' | 'ko' | 'ja' | 'zh' | 'zh-TW' | 'de' | 'ru'

export const LOCALE_META: Record<AppLocale, { label: string; short: string; dir: 'ltr' | 'rtl' }> = {
  en: { label: 'English (EN)', short: 'EN', dir: 'ltr' },
  'en-GB': { label: 'English UK (EN-GB)', short: 'GB', dir: 'ltr' },
  ar: { label: 'Arabic (AR)', short: 'AR', dir: 'rtl' },
  de: { label: 'Deutsch (DE)', short: 'DE', dir: 'ltr' },
  ru: { label: 'Русский (RU)', short: 'RU', dir: 'ltr' },
  id: { label: 'Bahasa Indonesia (ID)', short: 'ID', dir: 'ltr' },
  ko: { label: '한국어 (KO)', short: 'KO', dir: 'ltr' },
  ja: { label: '日本語 (JA)', short: 'JA', dir: 'ltr' },
  zh: { label: '简体中文 (ZH)', short: 'ZH', dir: 'ltr' },
  'zh-TW': { label: '繁體中文 (ZH-TW)', short: '繁', dir: 'ltr' },
}

/** Locale codes sorted alphabetically by display label — use for every language selector dropdown. */
export const SORTED_LOCALES: AppLocale[] = (Object.keys(LOCALE_META) as AppLocale[]).sort((a, b) =>
  LOCALE_META[a].label.localeCompare(LOCALE_META[b].label),
)

const savedLocale = (typeof localStorage !== 'undefined' && localStorage.getItem('tfo-locale')) as AppLocale | null

export const i18n = createI18n({
  legacy: false,
  locale: savedLocale || 'en',
  fallbackLocale: 'en',
  messages: { en, 'en-GB': enGB, id, ar, ko, ja, zh, 'zh-TW': zhTW, de, ru },
})

/** Apply locale + dir attribute to <html> */
export function applyLocale(loc: AppLocale) {
  ;(i18n.global.locale as unknown as { value: string }).value = loc
  const meta = LOCALE_META[loc]
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('dir', meta.dir)
    document.documentElement.setAttribute('lang', loc === 'en' ? 'en-US' : loc)
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('tfo-locale', loc)
  }
}

// Apply on load
if (typeof window !== 'undefined') {
  applyLocale((savedLocale || 'en') as AppLocale)
}
