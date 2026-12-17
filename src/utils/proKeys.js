/**
 * Бизнес-логика PRO-ключей: статусы, «платность», строки доступа. Ключ:
 * {id, num, user, name, note, configs, proto, sold, off, lastVisit, gb, usedGb,
 * createdAt}. Тарифов и сроков у ключей нет (PRO_STATE_TRIAL.md 6.1): платный
 * ключ - тот, за который бригадир указал сумму продажи.
 */

import {INACTIVE_DAYS, BASIC_QUOTA_GB} from '@/assets/constants/proConstants';
import {daysSinceVisit} from '@/utils/proFormat';

/** Платный ключ: указана сумма продажи (так же считает аналитика узла). */
export function isPaid(key) {
  return (key.sold || 0) > 0;
}

/** Статус ключа: off (деактивирован) / idle (ни разу не подключался) / ok. */
export function statusOf(key) {
  if (key.off) return 'off';
  if (!key.lastVisit) return 'idle';
  return 'ok';
}

/**
 * Строка доступа ключа. Реальный режим: сохраненные при создании конфиги
 * (vless/outline из keydesk); ключи, созданные до PRO, строк не имеют - null.
 * Мок-режим: синтетика keyString.
 */
export function accessString(key, proto, format) {
  if (key.configs) {
    // «ссылка» - страница конфига VPNGen (одна на ключ), «ключ» - строка протокола.
    if (format === 'link') return key.configs.link || null;
    return key.configs[proto] || null;
  }
  return keyString(key, proto, format);
}

/** Формат по умолчанию: ссылка, если она сохранена; иначе строка протокола. */
export function defaultFormat(key) {
  if (key.configs && !key.configs.link) return 'key';
  return 'link';
}

/** Доступные протоколы ключа (null - использовать полный мок-набор). */
export function availableProtos(key) {
  if (key.configs) {
    const order = ['vless', 'outline'];
    return Object.keys(key.configs)
      .filter((p) => p !== 'link' && key.configs[p])
      .sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }
  return null;
}

/**
 * «Нет подключений 30+ дней»: ключ подключался раньше, но последний вход
 * 30+ дней назад. Ни разу не использованные (в т.ч. сегодняшние) сюда не входят.
 */
export function isInactive30(key) {
  return !key.off && Boolean(key.lastVisit) && daysSinceVisit(key.lastVisit) >= INACTIVE_DAYS;
}

/**
 * Расход за месяц (ГБ) из остатка квоты keydesk (MonthlyQuotaRemainingGB).
 * Считается при обычной квоте; остаток больше квоты или отсутствие числа -
 * null, «данных нет».
 */
export function usedFromRemaining(remaining) {
  if (typeof remaining !== 'number' || remaining < 0 || remaining > BASIC_QUOTA_GB) return null;
  return Math.round((BASIC_QUOTA_GB - remaining) * 10) / 10;
}

/**
 * Использованный за месяц трафик (ГБ) или null, если посчитать нельзя.
 * Ключи с бэкенда несут usedGb (число или null) - см. mapRealUser/enrichUser;
 * у мок-фикстуры поля нет, там gb - это сразу расход, как в макете.
 */
export function usedGb(key) {
  if (typeof key.usedGb === 'number') return key.usedGb;
  if (key.usedGb === null) return null;
  return key.gb || 0;
}

/** Живые платные ключи. */
export function paidKeys(keys) {
  return keys.filter((k) => isPaid(k) && !k.off);
}

/** Сумма цен продажи живых платных ключей (ожидаемая выручка по ключнице). */
export function incomeOf(keys) {
  return paidKeys(keys).reduce((sum, k) => sum + (k.sold || 0), 0);
}

/**
 * Синтез строки доступа (ссылка/ключ) - как в макете, детерминирован от num.
 * Только для мок-стенда: реальные ключи несут configs.
 */
export function keyString(key, proto, format) {
  const tail = `0000${(key.num * 7919 % 65536).toString(16)}`.slice(-4);
  const isKey = format === 'key';

  if (proto === 'outline') {
    return isKey
      ? `ss://Y2hhY2hhMjA6${tail}QG5vZGUtc2V2ZXJAvpn.gen:8388#${key.user}`
      : `https://get.vpn.gen/outline/${key.user}-${tail}`;
  }
  if (proto === 'gate19') {
    return isKey
      ? `G19.${tail}.KDZhNmI3YzhkOWUw.${key.user}`
      : `gate19://${tail}@node-sever.vpn.gen:4433#${key.user}`;
  }
  return isKey
    ? `VLS.${tail}.OWY0YS00YzExLWI3ZTI.${key.user}`
    : `vless://${tail}-9f4a-4c11-b7e2-${key.user}@node-sever.vpn.gen:443?type=tcp&security=reality#${key.user}`;
}
