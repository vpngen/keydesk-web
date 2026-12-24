// Инвойсы PRO. На узле следующий инвойс оценивает keydesk (GET /pro/invoices,
// keydesk/proinvoice.go): подписка целиком плюс ключи сверх включённых - за
// дни работы внутри периода. Здесь: разбор ответа узла в camelCase и та же
// арифметика для мок-стенда и демо-файла, где узла нет. Суммы в центах.

export const DEFAULT_PRO_PRICES = {
  subscription_cents: 2000,
  first_month_cents: 1000,
  extra_basic_cents: 200,
  extra_unlim_cents: 400,
  included_keys: 3,
  currency: 'EUR',
};

// Цена дополнительного ключа за месяц по виду: Unlim дороже, неизвестный вид
// считается как Basic (так же в keydesk/proinvoice.go).
export const extraKeyCents = (prices, kind) => (kind === 'unlim' ? prices.extra_unlim_cents : prices.extra_basic_cents);

const DAY = 86400000;
const TRIAL_DAYS = 14;

const ceilDays = (ms) => (ms <= 0 ? 0 : Math.ceil(ms / DAY));

const addMonths = (d, m) => {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + m);
  return r;
};

const prorate = (cents, days, periodDays) => {
  if (periodDays <= 0 || days <= 0) return 0;
  if (days >= periodDays) return cents;
  return Math.round((cents * days) / periodDays);
};

const parseDate = (v) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/**
 * Оценка следующего инвойса в форме ответа узла (snake_case). Ключи - как их
 * отдаёт стор (expiresAt) или мок-бэкенд (expires_at); дата выпуска ключа
 * восстанавливается как «срок минус месяц», ключи без срока считаются самыми
 * старыми. Null, если PRO не активен.
 */
export function estimateProInvoice({state, until, since, keys: allKeys = [], prices = DEFAULT_PRO_PRICES, now = new Date()}) {
  if (state !== 'trial' && state !== 'paid') return null;
  // VIP-ключи партнёра (kind vip) подписка не оплачивает: ни слота, ни строки (как keydesk/proinvoice.go).
  const keys = allKeys.filter((k) => k.kind !== 'vip');

  const sinceDate = parseDate(since);
  let to = parseDate(until);
  if (!to) {
    if (state === 'trial') to = new Date(now.getTime() + TRIAL_DAYS * DAY);
    else if (sinceDate) {
      to = sinceDate;
      for (let i = 0; i < 1200 && to <= now; i += 1) to = addMonths(to, 1);
    } else to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  }

  let from;
  if (state === 'trial') {
    from = new Date(to.getTime() - TRIAL_DAYS * DAY);
    if (sinceDate && sinceDate < to) from = sinceDate;
  } else from = addMonths(to, -1);

  const monthDays = Math.max(1, ceilDays(to - addMonths(to, -1)));

  // Подписка начисляется целиком в день инвойса, «на сегодня» у неё нет.
  const lines = [state === 'trial'
    ? {kind: 'subscription', variant: 'first_month', amount_cents: prices.first_month_cents, accrued_cents: 0}
    : {kind: 'subscription', variant: 'month', amount_cents: prices.subscription_cents, accrued_cents: 0}];

  const lives = keys.map((key) => {
    const expiry = parseDate(key.expiresAt || key.expires_at);
    return {key, known: Boolean(expiry), expiry, issue: expiry ? addMonths(expiry, -1) : null};
  }).sort((a, b) => {
    if (a.known !== b.known) return a.known ? 1 : -1;
    if (a.known && a.issue - b.issue !== 0) return a.issue - b.issue;
    return String(a.key.id).localeCompare(String(b.key.id));
  });

  // В триале дополнительные ключи бесплатны (решение 39): строки есть, суммы нули.
  const free = state === 'trial';
  let extra = 0;
  lives.forEach((life, i) => {
    if (i < prices.included_keys) return;
    // Ключ без дат - весь месяц, прожито - истёкшая часть периода.
    let days = monthDays;
    let soFar = ceilDays(now - from);
    if (life.known) {
      const start = life.issue < from ? from : life.issue;
      const end = life.expiry > to ? to : life.expiry;
      days = Math.min(monthDays, ceilDays(end - start));
      soFar = ceilDays(Math.min(end, now) - start);
    }
    if (!days) return;
    soFar = Math.min(soFar, days);
    lines.push({
      kind: 'key',
      variant: life.key.kind,
      key_id: life.key.id,
      label: life.key.label || '',
      days,
      period_days: monthDays,
      amount_cents: free ? 0 : prorate(extraKeyCents(prices, life.key.kind), days, monthDays),
      accrued_days: soFar,
      accrued_cents: free ? 0 : prorate(extraKeyCents(prices, life.key.kind), soFar, monthDays),
      ...(free ? {free: true} : {}),
    });
    extra += 1;
  });

  return {
    state,
    date: to.toISOString(),
    period_from: from.toISOString(),
    period_to: to.toISOString(),
    lines,
    total_cents: lines.reduce((s, l) => s + l.amount_cents, 0),
    included_keys: prices.included_keys,
    extra_keys: extra,
    accrued_at: now.toISOString(),
    accrued_cents: lines.reduce((s, l) => s + (l.accrued_cents || 0), 0),
  };
}

/** Ответ узла (или мока) → форма для компонентов. */
export function mapProInvoices(raw = {}) {
  const prices = {...DEFAULT_PRO_PRICES, ...(raw.prices || {})};
  const next = raw.next ? {
    state: raw.next.state,
    date: raw.next.date,
    periodFrom: raw.next.period_from,
    periodTo: raw.next.period_to,
    totalCents: raw.next.total_cents || 0,
    includedKeys: raw.next.included_keys ?? prices.included_keys,
    extraKeys: raw.next.extra_keys || 0,
    accruedAt: raw.next.accrued_at || '',
    accruedCents: raw.next.accrued_cents || 0,
    lines: (raw.next.lines || []).map((l) => ({
      kind: l.kind,
      variant: l.variant || '',
      keyId: l.key_id || '',
      label: l.label || '',
      days: l.days || 0,
      periodDays: l.period_days || 0,
      amountCents: l.amount_cents || 0,
      accruedDays: l.accrued_days || 0,
      accruedCents: l.accrued_cents || 0,
      free: l.free === true,
      endedAt: l.ended_at || '',
    })),
  } : null;

  return {
    preliminary: raw.preliminary !== false,
    keysKnown: raw.keys_known === true,
    prices: {
      subscriptionCents: prices.subscription_cents,
      firstMonthCents: prices.first_month_cents,
      extraBasicCents: prices.extra_basic_cents,
      extraUnlimCents: prices.extra_unlim_cents,
      includedKeys: prices.included_keys,
      currency: prices.currency || 'EUR',
    },
    next,
    history: [],
  };
}
