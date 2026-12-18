import { transliterate } from './transliterate'
import { isCyrillicLocale } from '@/i18n'

/**
 * Подпись VPN из vpn_sistems_config.json: для кириллических локалей (ru, ky) — как в файле;
 * для остальных локалей кириллица транслитерируется, латиница без изменений.
 */
export function displayVpnNameFromConfig(configKey, vpnNameMap, locale) {
  const raw = vpnNameMap?.[configKey] ?? configKey
  if (!raw || typeof raw !== 'string') {
    return configKey
  }
  if (isCyrillicLocale(locale)) {
    return raw
  }
  return transliterate(raw)
}
