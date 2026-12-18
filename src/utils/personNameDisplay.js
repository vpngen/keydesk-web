import { transliterate } from './transliterate'
import { isCyrillicLocale } from '@/i18n'

/**
 * Имя пользователя с бэка: для кириллических локалей (ru, ky) без изменений, для прочих — латиница.
 */
export function displayPersonName(name, locale) {
  if (name == null || typeof name !== 'string') {
    return name ?? ''
  }
  if (isCyrillicLocale(locale)) {
    return name
  }
  return transliterate(name)
}

/** Поиск по имени: учитывает и кириллицу с бэка, и латиницу (транслит) в некириллических локалях */
export function personNameMatchesFilter(userName, filterText, locale) {
  if (!filterText?.trim()) {
    return true
  }
  const f = filterText.toLowerCase()
  const raw = (userName || '').toLowerCase()
  if (raw.includes(f)) {
    return true
  }
  if (!isCyrillicLocale(locale) && userName) {
    return transliterate(userName).toLowerCase().includes(f)
  }
  return false
}
