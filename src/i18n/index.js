import { createI18n } from 'vue-i18n'
import { demoMessages } from '@/demo'

const STORAGE_KEY = 'app_locale'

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

function getInitialLocale(preferred) {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'ru') {
      return saved
    }
  } catch {
    /* ignore */
  }
  return preferred || browserPreferredLocale()
}

/**
 * Славянские формы множественного числа: «0 ключей | {n} ключ | {n} ключа | {n} ключей».
 * При 3 формах в сообщении индекс 0 используется и для нуля.
 */
function slavicPluralRule(choice, choicesLength) {
  if (choice === 0 && choicesLength === 4) {
    return 0
  }
  const teen = choice % 100 > 10 && choice % 100 < 20
  const lastDigit = choice % 10
  const offset = choicesLength === 4 ? 1 : 0
  if (!teen && lastDigit === 1) {
    return offset
  }
  if (!teen && lastDigit >= 2 && lastDigit <= 4) {
    return offset + 1
  }
  return offset + 2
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
  // Демо-файл открывают с диска, fetch там недоступен: переводы вшиты при сборке.
  // Демо-файл всегда открывается по-русски, язык браузера не учитывается.
  const demoLocales = demoMessages()
  if (demoLocales) {
    return makeI18n(demoLocales, 'ru')
  }

  const ruRes = await fetch(localeJsonUrl('ru.json'), { cache: 'no-cache' })
  const enRes = await fetch(localeJsonUrl('en.json'), { cache: 'no-cache' })

  if (!ruRes.ok) {
    throw new Error(`Failed to load ru.json: ${ruRes.status}`)
  }
  if (!enRes.ok) {
    throw new Error(`Failed to load en.json: ${enRes.status}`)
  }

  const [ru, en] = await Promise.all([ruRes.json(), enRes.json()])

  return makeI18n({ ru, en })
}

function makeI18n(messages, preferred) {
  return createI18n({
    legacy: false,
    locale: getInitialLocale(preferred),
    fallbackLocale: 'ru',
    pluralRules: {
      ru: slavicPluralRule,
    },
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
