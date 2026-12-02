import { createI18n } from 'vue-i18n'

const STORAGE_KEY = 'app_locale'

/** Locales shipped as `public/locales/<code>.json`; the first one is the fallback. */
export const LOCALES = ['ru', 'en', 'ky']

/** Locales whose user and VPN names are shown in Cyrillic (no transliteration). */
const CYRILLIC_LOCALES = ['ru', 'ky']

export function isCyrillicLocale(locale) {
  return CYRILLIC_LOCALES.includes(locale)
}

function browserPreferredLocale() {
  if (typeof navigator === 'undefined') {
    return 'ru'
  }
  const list = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const raw of list) {
    if (!raw) continue
    const code = String(raw).toLowerCase().split('-')[0]
    if (code === 'ru') {
      return 'ru'
    }
  }
  return 'en'
}

function savedLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return LOCALES.includes(saved) ? saved : ''
  } catch {
    return ''
  }
}

/** True once the brigadier has picked a language with the switch (persisted). */
export function hasSavedLocale() {
  return Boolean(savedLocale())
}

function getInitialLocale() {
  return savedLocale() || browserPreferredLocale()
}

/** Базовый путь приложения (Vue CLI `publicPath`) + путь к JSON в `public/locales/`. */
function localeJsonUrl(filename) {
  const raw = import.meta.env.BASE_URL || '/'
  const base = raw.endsWith('/') ? raw : `${raw}/`
  return `${base}locales/${filename}`
}

/** Оверлей переводов странового оформления: `public/locales/themes/<name>.<locale>.json`. */
export function themeLocaleJsonUrl(name, locale) {
  return localeJsonUrl(`themes/${name}.${locale}.json`)
}

/**
 * Загружает переводы по HTTP из `public/locales/*.json` (после сборки — из корня деплоя).
 * Файлы можно править на сервере без пересборки фронта.
 */
export async function setupI18n() {
  const responses = await Promise.all(
    LOCALES.map((code) => fetch(localeJsonUrl(`${code}.json`), { cache: 'no-cache' })),
  )
  responses.forEach((res, i) => {
    if (!res.ok) {
      throw new Error(`Failed to load ${LOCALES[i]}.json: ${res.status}`)
    }
  })
  const loaded = await Promise.all(responses.map((res) => res.json()))
  const messages = Object.fromEntries(LOCALES.map((code, i) => [code, loaded[i]]))

  return createI18n({
    legacy: false,
    locale: getInitialLocale(),
    fallbackLocale: LOCALES[0],
    // Partial locales (ky) fall back to ru key by key; keep the console quiet about it.
    missingWarn: false,
    fallbackWarn: false,
    messages,
  })
}

export function persistLocale(locale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    /* ignore */
  }
}
