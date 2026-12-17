/**
 * Ачивки PRO и реакции кабанчика в аналитике: чистая логика без состояния.
 * Спека: Confluence «Ачивки в ключницу / Key Desk achievements» (Наташа, 2026-11-19).
 *
 * Деньги считаются по экономике расчётного цикла из GET /pro/analytics:
 * доход = цены продажи живых платных ключей, стоимость PRO = подписка (её цена
 * живёт в ministry и на узел не приходит, пока 0; у ключей себестоимости нет).
 * Денежные ачивки поэтому ждут цену подписки; «бригада вышла в плюс» имеет
 * смысл только при подписке > 0.
 */

import {PRO_GROWTH_NOTICE_KEYS, PRO_SUBSCRIPTION_PRICE} from '@/assets/constants/proConstants';
import {devKnob} from '@/utils/devKnob';

export {devKnob};

export const ACHIEVEMENT_IDS = [
  'pro_start',
  'first_paid_key',
  'first_income',
  'half_paid_off',
  'paid_off',
  'in_profit',
  'keys_5',
  'keys_10',
];

export const REACTION_IDS = ['trend_up', 'trend_down', 'not_paid_off'];

export const KEY_MILESTONES = {keys_5: 5, keys_10: 10};

/**
 * Уведомление о росте (не ачивка, на полке нет): после PRO_GROWTH_NOTICE_KEYS платных
 * ключей один раз предлагаем написать в поддержку про более масштабный продукт.
 */
export const GROWTH_NOTICE_ID = 'growth_100';

// Дев-ручки (только dev/stage, utils/devKnob): ?proAch=reset | all | <id,id,...>
// (превью карточек по очереди; одноразовая, после срабатывания убирается из
// адреса), ?proReaction=<id реакции>, ?proSubscription=<евро в месяц>.

/** Цена PRO-подписки за цикл, евро. */
export function subscriptionPrice() {
  const override = Number(devKnob('proSubscription'));
  return Number.isFinite(override) && override > 0 ? override : PRO_SUBSCRIPTION_PRICE;
}

/** Платный ключ: указана сумма продажи (тарифов у ключей больше нет), независимо от статуса. */
export function isPaidKey(key) {
  return (key.sold || 0) > 0;
}

/** Ключ с учтённым доходом («продал за» > 0). */
export function hasIncome(key) {
  return (key.sold || 0) > 0;
}

/** Экономика цикла: доход, стоимость PRO, прибыль (евро). */
export function economicsOf(analytics, subscription = subscriptionPrice()) {
  const e = analytics?.economics || {};
  const income = e.expectedRevenue || 0;
  const keyCost = 0;
  const cost = subscription + keyCost;
  return {income, keyCost, subscription, cost, profit: income - cost};
}

/**
 * Денежные ачивки, условия которых выполнены при такой картине. Вехи
 * накопительные: «половина» выполнена всегда, когда доход не меньше половины
 * текущих расходов, даже если «окупился» наступил тем же шагом (Yusup, 2026-12-04).
 */
export function moneyAchievements(econ) {
  const ids = [];
  if (econ.cost > 0 && econ.income >= econ.cost / 2) ids.push('half_paid_off');
  if (econ.cost > 0 && econ.income >= econ.cost) ids.push('paid_off');
  if (econ.subscription > 0 && econ.profit > 0) ids.push('in_profit');
  return ids;
}

/** Уведомление о росте, если платных ключей уже не меньше порога. */
export function growthNotice(keys) {
  return keys.filter(isPaidKey).length >= PRO_GROWTH_NOTICE_KEYS ? [GROWTH_NOTICE_ID] : [];
}

/** Ачивки по ключам, условия которых выполнены для такого списка. */
export function keyAchievements(keys) {
  const paid = keys.filter(isPaidKey).length;
  const ids = [];
  if (paid >= 1) ids.push('first_paid_key');
  if (keys.some(hasIncome)) ids.push('first_income');
  Object.entries(KEY_MILESTONES).forEach(([id, n]) => {
    if (paid >= n) ids.push(id);
  });
  return ids;
}

/**
 * Реакция кабанчика на аналитику. Приоритет: падение, рост, «пока в минусе».
 * Падение - платных ключей стало меньше, чем в прошлом месяце; рост - их стало
 * больше или доход цикла выше прошлого месяца.
 */
export function reactionFor(analytics, subscription = subscriptionPrice()) {
  if (!analytics) return null;
  const net = analytics.paidUsers?.net || 0;
  const months = analytics.months || [];
  const last = months[months.length - 1];
  const prev = months[months.length - 2];
  const incomeGrew = Boolean(last && prev && last.available && prev.available && last.expected > prev.expected);
  if (net < 0) return 'trend_down';
  if (net > 0 || incomeGrew) return 'trend_up';
  const econ = economicsOf(analytics, subscription);
  if (econ.income > 0 && econ.income < econ.cost) return 'not_paid_off';
  return null;
}
