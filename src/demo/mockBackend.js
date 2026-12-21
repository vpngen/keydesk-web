/**
 * Бэкенд кейдеска внутри браузера для демо-сборки: адаптер axios вместо HTTP.
 * Повторяет dev/mock-keydesk.py (токен, список ключей, статистика, уведомления,
 * VIP-ключи) и дополнительно умеет выпускать и удалять ключи обычного кабинета.
 * Состояние хранится в localStorage, чтобы пережить перезагрузку.
 *
 * В виде PRO список ключей отдаётся как 404: тогда src/api/pro.js берёт
 * посевную бригаду из макета (16 ключей), а правки ключей сам пишет в
 * localStorage (proMockOverrides).
 */

import axios from 'axios';
import {readDemoSettings} from './index';
import {DEFAULT_PRO_PRICES, estimateProInvoice} from '@/utils/proInvoice';

const USERS_KEY = 'keydeskDemo.users.v1';
const NETWORK_LABELS_KEY = 'keydeskDemo.networkLabels.v1';
const MESSAGES_KEY = 'keydeskDemo.messages.v1';
const BRIGADE_ID = '0b131356-0000-4000-8000-000000000000';
const VIP_URL = 'https://demo.keydesk.invalid/vip';
const TOTAL_SLOTS = 250;
const LATENCY_MS = 120;

const WIKI = 'https://ru.wikipedia.org/wiki/';
const DAY = 24 * 60 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const readJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
};

const b64url = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`);

function makeToken(mode) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: 'demo-keydesk',
    sub: BRIGADE_ID,
    aud: ['keydesk'],
    exp: now + 3600,
    nbf: now - 60,
    iat: now - 60,
    jti: uuid(),
    external_ip: '127.0.0.1',
    vip: mode === 'vip',
    pro: false,
    country: 'ru',
  };
  if (mode === 'vip') payload.vip_url = VIP_URL;
  const header = {alg: 'ES256', typ: 'JWT', kid: 'demo'};
  return [b64url(JSON.stringify(header)), b64url(JSON.stringify(payload)), b64url('demo-signature')].join('.');
}

function user(name, status, hoursAgo, person, desc, link, quota = 100) {
  return {
    UserID: uuid(),
    UserName: name,
    Status: status,
    CreatedAt: new Date(Date.now() - 90 * DAY).toISOString(),
    LastVisitHour: hoursAgo === null ? null : new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString(),
    MonthlyQuotaRemainingGB: quota,
    PersonName: person,
    PersonDesc: desc,
    PersonDescLink: link,
  };
}

function seedUsers() {
  return [
    user('Весёлый Барсук', 'green', 1, 'Антон Чехов', 'Писатель, драматург.', `${WIKI}Чехов,_Антон_Павлович`),
    user('Хитрый Лис', 'green', 3, 'Софья Ковалевская', 'Математик.', `${WIKI}Ковалевская,_Софья_Васильевна`),
    user('Тихий Ёж', 'green', 26, 'Дмитрий Менделеев', 'Химик.', `${WIKI}Менделеев,_Дмитрий_Иванович`),
    user('Смелый Заяц', 'yellow', 50, 'Анна Ахматова', 'Поэт.', `${WIKI}Ахматова,_Анна_Андреевна`),
    user('Мудрый Филин', 'grey', 800, 'Константин Циолковский', 'Учёный, основоположник космонавтики.', `${WIKI}Циолковский,_Константин_Эдуардович`),
    user('Быстрый Олень', 'black', null, 'Михаил Булгаков', 'Писатель.', `${WIKI}Булгаков,_Михаил_Афанасьевич`),
    user('Ловкий Бобр', 'red', 5, 'Валентина Терешкова', 'Космонавт.', `${WIKI}Терешкова,_Валентина_Владимировна`, 0),
    user('Зоркий Сокол', 'green', 12, 'Иван Павлов', 'Физиолог.', `${WIKI}Павлов,_Иван_Петрович`),
    user('Добрый Медведь', 'green', 7, 'Марина Цветаева', 'Поэт.', `${WIKI}Цветаева,_Марина_Ивановна`),
    user('Шустрый Волк', 'yellow', 30, 'Лев Ландау', 'Физик.', `${WIKI}Ландау,_Лев_Давидович`),
  ];
}

const ADJECTIVES = ['Новый', 'Бодрый', 'Рыжий', 'Строгий', 'Ранний', 'Серый', 'Светлый', 'Поздний'];
const ANIMALS = ['Кот', 'Дрозд', 'Выдра', 'Крот', 'Лось', 'Чиж', 'Енот', 'Стриж'];

function newUserName(count) {
  return `${ADJECTIVES[count % ADJECTIVES.length]} ${ANIMALS[Math.floor(count / ADJECTIVES.length) % ANIMALS.length]}`;
}

function seedMessages() {
  const at = (daysAgo) => new Date(Date.now() - daysAgo * DAY).toISOString();
  return [
    {
      id: 'demo-msg-1',
      title: 'Обновление приложений',
      text: 'Вышли новые версии приложений для всех платформ. Попросите пользователей обновиться: соединение станет стабильнее.',
      time: at(2),
      priority: 1,
      is_read: false,
    },
    {
      id: 'demo-msg-2',
      title: 'Плановые работы',
      text: 'В ближайшую субботу с 03:00 до 04:00 UTC возможны короткие перерывы связи. Ключи и настройки не меняются.',
      time: at(9),
      priority: 1,
      is_read: true,
    },
  ];
}

function stats(users) {
  const active = [3, 4, 4, 6, 7, 9, 9, 10, 11, 12, 12, 8];
  const total = [4, 5, 6, 7, 8, 10, 10, 11, 12, 12, 13, 13];
  const traffic = [120.5, 150.2, 180.0, 210.4, 260.1, 320.9, 380.0, 420.3, 470.2, 510.8, 542.0, 160.3];
  const month = new Date().getMonth() + 1; // график ждёт 12 месяцев, последний - текущий
  const months = Array.from({length: 12}, (_, i) => ((month + i) % 12) + 1);
  return {
    ActiveUsers: months.map((m, i) => ({Month: m, Value: active[i]})),
    TotalUsers: months.map((m, i) => ({Month: m, Value: total[i]})),
    TotalTrafficGB: months.map((m, i) => ({Month: m, Value: traffic[i]})),
    FreeSlots: TOTAL_SLOTS - users.length,
    TotalSlots: TOTAL_SLOTS,
  };
}

/** Ответ POST /user обычного кабинета: конфиги ненастоящие, но формата правильного. */
function newUser(users) {
  const name = newUserName(users.length);
  const slug = `demo-${users.length + 1}`;
  const fake = (len) => Array.from({length: len}, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');
  const wg = [
    '[Interface]',
    `PrivateKey = ${fake(43)}=`,
    'Address = 100.64.0.2/32',
    'DNS = 100.64.0.1',
    '',
    '[Peer]',
    `PublicKey = ${fake(43)}=`,
    'AllowedIPs = 0.0.0.0/0, ::/0',
    'Endpoint = demo.keydesk.invalid:51820',
    '# Демо-конфиг: соединение не установится',
  ].join('\n');
  const created = user(name, 'black', null, 'Демонстрация', 'Ключ выпущен в демо-режиме.', `${WIKI}Демонстрация`);
  return {
    user: created,
    response: {
      UserID: created.UserID,
      UserName: name,
      Domain: 'demo.keydesk.invalid',
      WireguardConfig: {TonnelName: name, FileName: `${slug}.conf`, FileContent: wg},
      AmnzOvcConfig: {TonnelName: name, FileName: `${slug}.vpn`, FileContent: `vpn://${fake(96)}`},
      OutlineConfig: {AccessKey: `ss://${fake(64)}@demo.keydesk.invalid:443#${encodeURIComponent(name)}`},
      Proto0Config: {AccessKey: `ss://${fake(64)}@demo.keydesk.invalid:8443#${encodeURIComponent(name)}`},
      VPNGenConfig: `vgc://${fake(120)}`,
      TotalSlots: TOTAL_SLOTS,
      FreeSlots: TOTAL_SLOTS - users.length - 1,
    },
  };
}

const vipKeys = () => ({
  data: [
    {user_id: 'vip-demo-1', good_content: 'vgc://demo-vip-key-1-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'},
    {user_id: 'vip-demo-2', good_content: 'vgc://demo-vip-key-2-BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'},
  ],
});

function respond(config, status, body, raw = false) {
  const data = raw ? body : JSON.stringify(body);
  const response = {
    data,
    status,
    statusText: status < 300 ? 'OK' : 'Error',
    headers: {'content-type': 'application/json'},
    config,
    request: {},
  };
  if (status < 300) return response;
  const code = status >= 500 ? axios.AxiosError.ERR_BAD_RESPONSE : axios.AxiosError.ERR_BAD_REQUEST;
  throw new axios.AxiosError(`demo backend: ${status}`, code, config, {}, response);
}

// Три PRO Unlim на месяц; названия и цены - как на узле, свои (localStorage).
// Ключи, выпущенные кнопкой за эту сессию демо.
const demoIssued = [];

function demoNetworkKeys() {
  const labels = readJson(NETWORK_LABELS_KEY, {});
  const until = new Date();
  until.setMonth(until.getMonth() + 1);
  const base = [1, 2, 3].map((n) => ({id: `demo-network-${n}`, kind: 'unlim'}));
  return base.concat(demoIssued).map((k) => ({
    id: k.id, kind: k.kind, product_id: '', expires_at: until.toISOString(), content: `https://vpn.works/p/${k.id}`,
    label: labels[k.id]?.label || '',
    sold_for_cents: labels[k.id]?.sold_for_cents || 0,
  }));
}

async function handle(config) {
  await sleep(LATENCY_MS);
  const method = (config.method || 'get').toLowerCase();
  const url = new URL(config.url || '/', 'http://demo.keydesk.invalid/');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const {mode} = readDemoSettings();

  let users = readJson(USERS_KEY, null);
  if (!users) {
    users = seedUsers();
    writeJson(USERS_KEY, users);
  }
  let messages = readJson(MESSAGES_KEY, null);
  if (!messages) {
    messages = seedMessages();
    writeJson(MESSAGES_KEY, messages);
  }

  if (method === 'post' && path === '/token') {
    return respond(config, 201, {Token: makeToken(mode)});
  }

  if (method === 'post' && path === '/pro/network-keys') {
    // Новый PRO-ключ из ключницы: в демо он появляется сразу (в проде через министерство).
    const settings = readDemoSettings();
    if (settings.proState !== 'paid') return respond(config, 409, {code: 409, status: 'not_paid'});
    const body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : (config.data || {});
    const kind = body.kind === 'basic' ? 'basic' : 'unlim';
    const id = `demo-network-${4 + demoIssued.length}`;
    demoIssued.push({id, kind});
    return respond(config, 200, {code: 200, status: 'issued', kind, key_name: id, stored: true, active: 3 + demoIssued.length});
  }

  if (method === 'get' && path === '/pro/network-keys') {
    // PRO-ключи партнёрской сети: включённый набор свежей PRO-бригады, три
    // PRO Unlim на месяц, ссылки выдуманные; названия - как на узле, свои.
    if (mode !== 'pro') return respond(config, 403, {message: 'network keys are a PRO feature'});
    return respond(config, 200, {keys: demoNetworkKeys()});
  }

  if (method === 'get' && path === '/pro/invoices') {
    // Предварительный расчёт следующего инвойса - та же арифметика, что на
    // узле (utils/proInvoice); состояние и цена подписки из панели демо.
    if (mode !== 'pro') return respond(config, 403, {message: 'invoices are a PRO feature'});
    const settings = readDemoSettings();
    const state = ['trial', 'paid', 'expired', 'cancelled'].includes(settings.proState) ? settings.proState : 'trial';
    const prices = {...DEFAULT_PRO_PRICES};
    if (Number(settings.subscription) > 0) prices.subscription_cents = Math.round(Number(settings.subscription) * 100);
    const until = new Date();
    until.setDate(until.getDate() + (state === 'trial' ? 14 : 30));
    return respond(config, 200, {
      preliminary: true,
      keys_known: true,
      prices,
      next: estimateProInvoice({state, until, keys: demoNetworkKeys(), prices}),
      history: [],
    });
  }

  if (method === 'patch' && path.startsWith('/pro/network-keys/')) {
    const id = path.slice('/pro/network-keys/'.length);
    const body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : (config.data || {});
    const labels = readJson(NETWORK_LABELS_KEY, {});
    const cur = labels[id] || {};
    if (body.label !== undefined) cur.label = String(body.label).trim().slice(0, 60);
    if (body.sold_for_cents !== undefined) cur.sold_for_cents = Math.max(0, Number(body.sold_for_cents) || 0);
    if (!cur.label && !cur.sold_for_cents) delete labels[id];
    else labels[id] = cur;
    writeJson(NETWORK_LABELS_KEY, labels);
    return respond(config, 200, {id, label: cur.label || '', sold_for_cents: cur.sold_for_cents || 0});
  }

  if (method === 'get' && path === '/user') {
    // PRO: пусть фронт возьмёт посевную бригаду из макета (см. api/pro.js).
    if (mode === 'pro') return respond(config, 404, {message: 'demo: PRO keys come from the seed brigade'});
    return respond(config, 200, users);
  }

  if (method === 'post' && path === '/user') {
    const {user: created, response} = newUser(users);
    writeJson(USERS_KEY, users.concat([created]));
    // Как настоящий кейдеск: строка JSON, фронт разбирает её сам.
    return respond(config, 201, JSON.stringify(response), true);
  }

  if (method === 'delete' && path.startsWith('/user/')) {
    const id = path.slice('/user/'.length);
    writeJson(USERS_KEY, users.filter((u) => u.UserID !== id));
    return respond(config, 204, {});
  }

  if (method === 'get' && path === '/users/stats') {
    return respond(config, 200, stats(users));
  }

  if (method === 'get' && path === '/messages') {
    let list = messages.slice();
    if (url.searchParams.get('read') === 'false') list = list.filter((m) => !m.is_read);
    if (url.searchParams.get('read') === 'true') list = list.filter((m) => m.is_read);
    const priority = url.searchParams.get('priority');
    if (priority !== null) list = list.filter((m) => m.priority === Number(priority));
    const limit = Number(url.searchParams.get('limit'));
    const total = list.length;
    if (limit > 0) list = list.slice(0, limit);
    return respond(config, 200, {messages: list, total});
  }

  if (method === 'post' && path.startsWith('/messages/') && path.endsWith('/read')) {
    const id = path.slice('/messages/'.length, -'/read'.length);
    writeJson(MESSAGES_KEY, messages.map((m) => (m.id === id ? {...m, is_read: true} : m)));
    return respond(config, 200, {});
  }

  if (method === 'post' && path === '/vip') {
    return respond(config, 200, vipKeys());
  }

  return respond(config, 404, {message: `demo: no route for ${method.toUpperCase()} ${path}`});
}

/** Включить мок: все запросы axios идут сюда, сеть не трогается. */
export function installMockBackend() {
  axios.defaults.adapter = handle;
}
