/**
 * Сервисный слой PRO. Два режима:
 *
 * - РЕАЛЬНЫЙ (JWT принёс claim `pro` = true): ключи и их PRO-атрибуты (название,
 *   комментарий, «продал за») живут в keydesk - GET /user, PATCH /user/:id/pro,
 *   PATCH /user/:id/block|unblock, POST/DELETE /user; аналитику считает узел -
 *   GET /pro/analytics. Тарифов, сроков и инвойсов у ключей больше нет
 *   (PRO_STATE_TRIAL.md 6.1): платный ключ - это ключ с указанной суммой продажи;
 *   подписка PRO постоплатная, живёт в ministry, её состояние приходит в токене
 *   (`pro_state`, `pro_until`, см. useProSubscription).
 * - МОК (dev/stage/демо с ?pro=true без claim): детерминированное обогащение
 *   поверх GET /user либо посевная бригада из макета; мутации в localStorage.
 *   На боевом хосте мок недостижим: без claim PRO-маршруты закрыты, ручки
 *   выключены, а здесь каждая мок-ветка ещё раз проверяет isDevOrStageHost.
 *
 * Дев-ручки (только dev/stage): ?proEmpty=true - пустая бригада (мок),
 * ?proState=trial|paid|expired - состояние подписки в баннере (мок).
 */

import axios from 'axios';
import {usedFromRemaining} from '@/utils/proKeys';
import {apiLink, isDevOrStageHost} from '@/const/api';
import {devKnob} from '@/utils/devKnob';
import {useAuthStore} from '@/store/auth';
import {useProfileStore} from '@/store/profile';
import {safeGetItem, safeSetItem} from '@/utils/safeStorage';
import {seedKeys, enrichUser} from '@/api/proMockData';
import {buildMockAnalytics} from '@/api/proMockAnalytics';
import {DEFAULT_PRO_PRICES, estimateProInvoice, mapProInvoices} from '@/utils/proInvoice';

const OVERRIDES_KEY = 'proMockOverrides';

const MOCK_BRIGADE_NAME = 'Северный узел';

function isRealPro() {
  return useProfileStore().isPRO === true;
}

// Режим (реальный / мок) известен только после токена: на dev-стенде с
// ?pro=true PRO-оформление поднимается до него, и без этого ожидания первый
// запрос ключей ушёл бы в мок-ветку. Без бэкенда (чистый мок) токена нет - это
// нормально, тогда остаёмся в моке.
async function ensureToken() {
  try {
    await useAuthStore().fetchToken();
  } catch {
    /* нет бэкенда: мок-стенд */
  }
}

function readOverrides() {
  try {
    return JSON.parse(safeGetItem(OVERRIDES_KEY)) || {};
  } catch {
    return {};
  }
}

function writeOverrides(overrides) {
  safeSetItem(OVERRIDES_KEY, JSON.stringify(overrides));
}

const withAuthRetry = async (request) => {
  const authStore = useAuthStore();
  await authStore.fetchToken();

  try {
    return await request();
  } catch (error) {
    if (error.response?.status === 401) {
      await authStore.fetchToken({force: true});
      return request();
    }
    throw error;
  }
};

function applyOverrides(keys) {
  const overrides = readOverrides();
  const byId = overrides.keys || {};
  const created = overrides.created || [];

  // Ключи, созданные на стенде до того, как createdAt стал записываться,
  // считаем выпущенными сегодня - иначе мок-аналитика не видит их «новыми».
  const stamp = new Date().toISOString();

  return keys
    .map((k) => (byId[k.id] ? {...k, ...byId[k.id]} : k))
    .concat(created.map((k) => ({...k, createdAt: k.createdAt || stamp, ...byId[k.id]})))
    .filter((k) => !k.deleted);
}

const hashString = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0; // eslint-disable-line no-bitwise
  }
  return h;
};

/**
 * Реальный пользователь keydesk → PRO-ключ (поля бэкенда, ничего мокового).
 * Ключ: {id, num, user, name, note, configs, proto, sold, off, lastVisit, gb,
 * usedGb, createdAt}; «платный» = sold > 0 (utils/proKeys.isPaid).
 */
function mapRealUser(user) {
  return {
    id: String(user.UserID),
    // num нужен только для синтеза строки доступа - детерминирован от id.
    num: (hashString(String(user.UserID)) % 899) + 100,
    user: user.UserName || '',
    name: user.ProLabel || '',
    note: user.ProNote || '',
    // {} (не null!) у ключей без сохраненных строк: реальный режим никогда
    // не должен падать в мок-синтезатор - иначе скопируют нерабочий ключ.
    configs: user.ProConfigs || {},
    proto: user.ProConfigs?.vless ? 'vless' : user.ProConfigs?.outline ? 'outline' : 'vless',
    sold: (user.SoldForCents || 0) / 100,
    off: Boolean(user.Blocked),
    lastVisit: user.LastVisitHour || null,
    gb: user.MonthlyQuotaRemainingGB ?? 0,
    // Расход считаем из остатка квоты; без данных - null.
    usedGb: usedFromRemaining(user.MonthlyQuotaRemainingGB),
    createdAt: user.CreatedAt || null,
  };
}

async function fetchUsers() {
  const r = await withAuthRetry(() => axios.get(`${apiLink}/user`));
  return Array.isArray(r.data) ? r.data : [];
}

/** Актуальное состояние одного ключа. Мок: null. */
export async function fetchProKey(id) {
  await ensureToken();
  if (!isRealPro()) return null;
  const users = await fetchUsers();
  const fresh = users.find((u) => String(u.UserID) === String(id));
  return fresh ? mapRealUser(fresh) : null;
}

/** GET /user + маппинг. Возвращает {brigadierName, brigadeName?, keys}. */
export async function fetchProKeys() {
  await ensureToken();
  if (isRealPro()) {
    const users = await fetchUsers();
    const [brigadier, ...rest] = users;
    return {
      brigadierName: brigadier?.UserName || '',
      keys: rest.map(mapRealUser),
    };
  }

  // Мок только на dev/stage/демо; на боевом хосте без claim сюда не попасть,
  // а если попали - пустая ключница, не чужая бригада из макета.
  if (!isDevOrStageHost) {
    return {brigadierName: '', keys: []};
  }

  if (devKnob('proEmpty') === 'true') {
    return {brigadierName: '', keys: applyOverrides([])};
  }

  try {
    const users = await fetchUsers();
    if (!users.length) throw new Error('empty users');

    const [brigadier, ...rest] = users;
    const source = rest.length ? rest : users;
    return {
      brigadierName: brigadier?.UserName || '',
      keys: applyOverrides(source.map(enrichUser)),
    };
  } catch {
    // Нет бэкенда (чистый мок-стенд) - посевная бригада из макета.
    return {brigadierName: 'Единственный Вильчек', brigadeName: MOCK_BRIGADE_NAME, keys: applyOverrides(seedKeys())};
  }
}

/** Название / комментарий / «продал за». */
export async function patchProKeyMeta(id, {name, note, sold}) {
  if (isRealPro()) {
    const body = {};
    if (name !== undefined) body.Label = name;
    if (note !== undefined) body.Note = note;
    if (sold !== undefined) body.SoldForCents = Math.round(sold * 100);
    await withAuthRetry(() => axios.patch(`${apiLink}/user/${id}/pro`, body));
    return;
  }

  const fields = {};
  if (name !== undefined) fields.name = name;
  if (note !== undefined) fields.note = note;
  if (sold !== undefined) fields.sold = sold;
  mockPatch(id, fields);
}

/** Деактивация/включение ключа - штатные block/unblock keydesk. */
export async function setProKeyOff(id, off) {
  if (isRealPro()) {
    await withAuthRetry(() => axios.patch(`${apiLink}/user/${id}/${off ? 'block' : 'unblock'}`));
    return;
  }

  // Включение только разрешает ключ: «последний вход» ставят реальные подключения.
  mockPatch(id, {off});
}

/**
 * Создание ключа. Реальный режим: POST /user, затем атрибуты, если заданы.
 * Возвращает созданный ключ (в моке - localKey как есть).
 */
export async function createProKey(payload, localKey) {
  if (isRealPro()) {
    const r = await withAuthRetry(() => axios.post(`${apiLink}/user`, null, {headers: {accept: 'application/json'}}));
    const created = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    const id = String(created.UserID);

    if (payload.name || payload.note || payload.sold) {
      await patchProKeyMeta(id, {name: payload.name, note: payload.note, sold: payload.sold});
    }

    const users = await fetchUsers();
    const fresh = users.find((u) => String(u.UserID) === id);
    return fresh ? mapRealUser(fresh) : null;
  }

  const overrides = readOverrides();
  overrides.created = (overrides.created || []).concat([localKey]);
  writeOverrides(overrides);
  return localKey;
}

export async function deleteProKey(id) {
  if (isRealPro()) {
    await withAuthRetry(() => axios.delete(`${apiLink}/user/${id}`));
    return;
  }

  mockPatch(id, {deleted: true});
}

function mockPatch(id, fields) {
  const overrides = readOverrides();
  overrides.keys = overrides.keys || {};
  overrides.keys[id] = {...overrides.keys[id], ...fields};
  writeOverrides(overrides);
}

const cents = (v) => (v || 0) / 100;

const mapRecommendation = (r) => ({count: r?.Count || 0, ids: r?.IDs || []});

/**
 * GET /pro/analytics: бизнес-метрики считает бэкенд (леджер + текущее
 * состояние ключей) - фронт ничего не суммирует по массиву ключей.
 * Форма ответа keydesk feature/pro-tier (PRO_STATE_TRIAL.md 6.1): платящий
 * пользователь = живой незаблокированный ключ с ценой продажи; денег на узле
 * нет, кроме ожидаемой выручки. Мок-стенд: приближение по ключам.
 */
export async function fetchProAnalytics(keys = []) {
  await ensureToken();
  if (!isRealPro()) return buildMockAnalytics(keys);
  const r = await withAuthRetry(() => axios.get(`${apiLink}/pro/analytics`));
  const a = r.data || {};
  const paid = a.PaidUsers || {};
  const renewals = a.Renewals || {};
  const recs = a.Recommendations || {};
  const thresholds = a.Thresholds || a.Config || {};
  return {
    period: {
      start: a.Period?.Start || null,
      end: a.Period?.End || null,
      index: a.Period?.Index || 0,
    },
    economics: {
      expectedRevenue: cents(a.Economics?.ExpectedRevenueCents),
    },
    paidUsers: {
      active: paid.Active || 0,
      newCount: paid.New || 0,
      stopped: paid.StoppedPaying || 0,
      net: paid.NetGrowth || 0,
      avgPrice: cents(paid.AverageSellingCents),
    },
    renewals: {
      status: renewals.Status || 'no_data',
      eligible: renewals.Eligible || 0,
      renewed: renewals.Renewed || 0,
      rate: renewals.RatePct || 0,
      changePp: typeof renewals.ChangePp === 'number' ? renewals.ChangePp : null,
      good: renewals.Good === true,
    },
    recommendations: {
      notRenewed: mapRecommendation(recs.NotRenewed),
      inactivePaid: mapRecommendation(recs.InactivePaid),
    },
    thresholds: {
      inactiveDays: thresholds.InactiveDays || 14,
      goodRenewalPct: thresholds.GoodRenewalPct || 75,
    },
    months: (a.Months || []).map((m) => ({
      month: m.Month,
      available: m.Available === true,
      reconstructed: m.Reconstructed === true,
      expected: cents(m.ExpectedCents),
    })),
  };
}


/**
 * PRO-ключи PRO (ключи партнёра): узел сам ходит к партнёру за списком
 * товаров и отдаёт только PRO-ключи, браузер партнёра не видит
 * (keydesk GET /pro/network-keys). Реальный режим только: в моке пусто,
 * мок-стенд отдаёт свой список тем же маршрутом.
 * Ключ: {id, kind: basic|unlim, productId, expiresAt, content}.
 */
// Мок-стенд и демо-файл: включённый набор свежей PRO-бригады, три PRO Unlim на
// месяц, ссылки выдуманные. На узле список приходит только с реального бэкенда.
const mockNetworkMeta = {};
// Мок: ключи, «выпущенные» кнопкой за эту сессию стенда.
const mockNetworkIssued = [];
// Demo: keys switched off from the keydesk (id -> when); they show as going
// for a few seconds and then leave the list, as the real partner does.
const mockNetworkRevoked = {};

function mockNetworkKeys() {
  const until = new Date();
  until.setMonth(until.getMonth() + 1);
  const base = [1, 2, 3].map((n) => ({id: `demo-network-${n}`, kind: 'unlim'}));
  return base.concat(mockNetworkIssued)
    .filter((k) => !mockNetworkRevoked[k.id] || Date.now() - mockNetworkRevoked[k.id] < 8000)
    .map((k) => ({
      id: k.id,
      kind: k.kind,
      productId: '',
      expiresAt: k.expiresAt || until.toISOString(),
      content: `https://vpn.works/p/${k.id}`,
      label: mockNetworkMeta[k.id]?.label || '',
      sold: mockNetworkMeta[k.id]?.sold || 0,
      revokeRequestedAt: mockNetworkRevoked[k.id] ? new Date(mockNetworkRevoked[k.id]).toISOString() : '',
    }));
}

/**
 * Выключить PRO-ключ сети из ключницы: DELETE /pro/network-keys/{id}. Узел
 * ставит запрос министерству в ту же очередь, что и выпуск; ключ ещё
 * несколько секунд виден как «выключается», потом уходит из списка. Прожитые
 * дни остаются в расчёте инвойса (решение 39). Ответ: {code, status, kind}.
 */
export async function revokeProNetworkKey(id) {
  await ensureToken();
  if (!isRealPro() && !isDevOrStageHost) {
    mockNetworkRevoked[id] = Date.now();
    return {code: 202, status: 'queued'};
  }
  try {
    const r = await withAuthRetry(() => axios.delete(`${apiLink}/pro/network-keys/${encodeURIComponent(id)}`));
    return {code: r.status || 202, ...(r.data || {}), status: r.data?.status || 'queued'};
  } catch (error) {
    const data = error?.response?.data;
    if (data && typeof data === 'object' && data.status) return {code: error.response.status, ...data};
    throw error;
  }
}

/**
 * Новый PRO-ключ сети прямо из ключницы: POST /pro/network-keys {kind}. Узел
 * несёт запрос в министерство через свой помощник, ответ министерства
 * возвращается как есть: {code, status, message, kind, key_name, stored, active,
 * until}. Статусы: issued | queued (узел положил запрос в очередь, министерство
 * заберёт за секунды) | already_queued | not_paid | rate_limited | cap_reached |
 * duplicate_request | no_billing_user | billing_mismatch | partner_error |
 * partner_off | issuer_off (на узле нет канала) | unreachable (сеть).
 * Ошибки HTTP не бросаются: ответ с кодом возвращается вызывающему.
 */
export async function issueProNetworkKey(kind) {
  await ensureToken();
  if (!isRealPro() && !isDevOrStageHost) {
    const state = devKnob('proState') || 'trial';
    if (state !== 'paid') return {code: 409, status: 'not_paid', kind};
    const until = new Date();
    until.setMonth(until.getMonth() + 1);
    const id = `demo-network-${4 + mockNetworkIssued.length}`;
    mockNetworkIssued.push({id, kind, expiresAt: until.toISOString()});
    return {code: 200, status: 'issued', kind, key_name: id, stored: true, active: 3 + mockNetworkIssued.length};
  }
  try {
    const r = await withAuthRetry(() => axios.post(`${apiLink}/pro/network-keys`, {kind}));
    return {code: 200, ...(r.data || {}), status: r.data?.status || 'issued'};
  } catch (error) {
    const resp = error?.response;
    if (!resp) return {code: 0, status: 'unreachable', kind};
    const data = resp.data && typeof resp.data === 'object' ? resp.data : {};
    return {code: resp.status, ...data, status: data.status || 'error', kind};
  }
}

/**
 * PATCH /pro/network-keys/{id}: название и «продал за» PRO-ключа сети хранит
 * узел (brigade.json); пустая строка / ноль снимают значение.
 */
export async function patchProNetworkKeyMeta(id, {label, sold}) {
  await ensureToken();
  if (!isRealPro() && !isDevOrStageHost) {
    mockNetworkMeta[id] = {...(mockNetworkMeta[id] || {}), ...(label !== undefined ? {label} : {}), ...(sold !== undefined ? {sold} : {})};
    return;
  }
  const body = {};
  if (label !== undefined) body.label = label;
  if (sold !== undefined) body.sold_for_cents = Math.round(sold * 100);
  await withAuthRetry(() => axios.patch(`${apiLink}/pro/network-keys/${encodeURIComponent(id)}`, body));
}

export async function fetchProNetworkKeys() {
  await ensureToken();
  if (!isRealPro() && !isDevOrStageHost) return mockNetworkKeys();
  const r = await withAuthRetry(() => axios.get(`${apiLink}/pro/network-keys`));
  const keys = Array.isArray(r.data?.keys) ? r.data.keys : [];
  return keys.map((k) => ({
    id: k.id,
    // vip - the partner's own key (the VIP subscription's or a bought VIP key): read-only in the list
    kind: k.kind === 'unlim' || k.kind === 'vip' ? k.kind : 'basic',
    label: k.label || '',
    sold: (k.sold_for_cents || 0) / 100,
    productId: k.product_id || '',
    expiresAt: k.expires_at || '',
    content: k.content || '',
    revokeRequestedAt: k.revoke_requested_at || '',
  }));
}

/**
 * GET /pro/invoices: предварительный расчёт следующего инвойса подписки. Его
 * считает узел (keydesk/proinvoice.go) из состояния подписки, списка PRO-ключей
 * и цен из своего env; настоящий инвойс и ссылка на оплату приходят в бот,
 * ответ так и помечен (preliminary). В чистом моке - та же арифметика
 * (utils/proInvoice) на вымышленных ключах и состоянии из ?proState=.
 */
export async function fetchProInvoices() {
  await ensureToken();
  if (!isRealPro() && !isDevOrStageHost) {
    const knob = devKnob('proState');
    const state = ['trial', 'paid', 'expired', 'cancelled'].includes(knob) ? knob : 'trial';
    const until = new Date();
    until.setDate(until.getDate() + (state === 'trial' ? 14 : 30));
    return mapProInvoices({
      preliminary: true,
      keys_known: true,
      prices: DEFAULT_PRO_PRICES,
      next: estimateProInvoice({state, until, keys: mockNetworkKeys()}),
      history: [],
    });
  }
  const r = await withAuthRetry(() => axios.get(`${apiLink}/pro/invoices`));
  return mapProInvoices(r.data || {});
}
