// Справочники PRO-интерфейса. Модель после PRO_STATE_TRIAL.md 6.1: у ключей нет
// тарифов и сроков, «платный» ключ - ключ с указанной суммой продажи; подписка
// PRO постоплатная (ministry), её состояние приходит в токене.

export const PRO_KINDS = ['free', 'paid'];

export const PRO_STATUSES = ['ok', 'off', 'idle'];

// Состояния подписки из claim `pro_state`.
export const PRO_SUBSCRIPTION_STATES = ['trial', 'paid', 'expired', 'cancelled'];

// Способы подключения на карточке. Gate 19 - приложение (поддерживает оба), не протокол.
export const PRO_PROTOCOLS = ['vless', 'outline'];

export const PRO_FORMATS = ['link', 'key'];

export const PRO_LIMITS = {
  name: 60,
  note: 400,
  sold: 7,
};

// Неактивность для аналитики: был вход, но 30+ дней назад.
export const INACTIVE_DAYS = 30;

// Месячная квота обычного ключа (ГБ) - по ней считаем расход из остатка квоты keydesk.
export const BASIC_QUOTA_GB = 100;

// Фиксированная плата за PRO в месяц, евро. Цена подписки живёт в ministry и на
// узел не приходит, поэтому 0; нужна ачивкам «окупилось» / «в плюсе»
// (utils/proAchievements), которые без неё не показываются.
export const PRO_SUBSCRIPTION_PRICE = 0;

// Мягкий потолок платных ключей: не запрет, а разовое уведомление со ссылкой на
// поддержку («возможно, тебя заинтересует более масштабный продукт»).
export const PRO_GROWTH_NOTICE_KEYS = 100;

// Бот поддержки PRO (справка, уведомление о росте).
export const SUPPORT_BOT_URL = 'https://t.me/vpngen_support';

// Бот бригадира: «PRO-ключ» в PRO-раскладке ведёт в него deep link-ом
// prokey_<id бригады из токена>, ключ выпускает ministry (PRO_STATE_TRIAL.md 8.8).
export const GENERATOR_BOT_URL = 'https://t.me/vpngeneratorbot';

// Виды PRO-ключей партнёра, как их отдаёт узел (GET /pro/network-keys).
export const NETWORK_KEY_KINDS = ['basic', 'unlim'];

// Сообщество PRO-бригадиров в SimpleX - «чат кабанчиков» (Иван Дроботов, 25.12.2026),
// блок на странице справки. Ссылка группы переписана со скриншота: СВЕРИТЬ с
// оригиналом перед релизом (0/O, l/I). Ссылка только для PRO-бригадиров.
export const COMMUNITY_CHAT_URL = 'https://smp11.simplex.im/g#puXs_nEXyn0AbMmmBNRR2LyrTMjF_EXaxG1FE4probM';
export const SIMPLEX_APP_URL = 'https://simplex.chat/';
