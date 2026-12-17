/**
 * Демо-сборка кейдеска: один HTML-файл без бэкенда для показа и ручного
 * тестирования (`node dev/build-demo.mjs` -> dist-demo/keydesk-demo.html).
 *
 * Этот модуль подключается как `@/demo` только при `--mode demo`; во всех
 * остальных режимах vite.config.js подменяет его на stub.js, так что демо-код
 * в обычный бандл не попадает вовсе. Настройки демо живут в localStorage и
 * подменяют дев-ручки адресной строки (?pro=true, ?proEmpty, ?proAch, ...),
 * чтобы с файлом можно было работать без правки адреса: см. DemoPanel.vue.
 */

export const IS_DEMO = true;

/** Переводы, вшитые при сборке (vite.config.js, define): с диска fetch недоступен. */
export function demoMessages() {
  return __DEMO_LOCALES__; // eslint-disable-line no-undef
}

/** Мок бэкенда и панель; грузится из main.js до первого запроса. */
export function loadDemo() {
  return import('./install');
}

/**
 * Ключи, которые видят ачивки: только выпущенные в демо (`local-*`). Посевная
 * бригада из макета уже выполняет почти все условия, а смысл демо - открыть их
 * своими действиями; её ключи остаются декорацией и аналитикой.
 */
export function demoAchievementKeys(keys) {
  return keys.filter((k) => !String(k.id).startsWith('seed-'));
}

/** Начать заново: все данные демо, ачивки, тур и язык живут в localStorage. */
export function resetDemo() {
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
}

/**
 * Полная перезагрузка на указанный маршрут. ?demo=<вид> из адреса убираем,
 * иначе он снова переопределит вид, выбранный в панели.
 */
export function reloadDemo(hash = '#/') {
  if (window.location.search) {
    window.location.replace(`${window.location.href.split(/[?#]/)[0]}${hash}`);
    return;
  }
  window.location.hash = hash;
  window.location.reload();
}

const SETTINGS_KEY = 'keydeskDemo.settings.v1';

export const DEMO_MODES = ['pro', 'free', 'vip'];

export const DEMO_DEFAULTS = {
  mode: 'pro', // вид кабинета: pro | free | vip
  empty: false, // PRO: пустая бригада вместо 16 ключей из макета
  proState: 'trial', // PRO: состояние подписки в баннере: trial | paid | expired
  subscription: 20, // PRO: цена подписки, евро в месяц (денежные ачивки)
  proAch: '', // одноразовая ручка ачивок: reset | all | <id,id,...>
};

export function readDemoSettings() {
  try {
    return {...DEMO_DEFAULTS, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {})};
  } catch {
    return {...DEMO_DEFAULTS};
  }
}

export function writeDemoSettings(patch) {
  const next = {...readDemoSettings(), ...patch};
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

/**
 * Значение дев-ручки по настройкам демо; null, если ручка не задана. Вызывающие сначала смотрят адресную строку, потом сюда.
 */
export function demoKnob(name) {
  const s = readDemoSettings();
  switch (name) {
    case 'pro':
      return s.mode === 'pro' ? 'true' : null;
    case 'vip':
      return s.mode === 'vip' ? 'true' : null;
    case 'proEmpty':
      return s.empty ? 'true' : null;
    case 'proState':
      return s.proState || null;
    case 'proSubscription':
      return Number(s.subscription) > 0 ? String(s.subscription) : null;
    case 'proAch':
      if (!s.proAch) return null;
      writeDemoSettings({proAch: ''});
      return s.proAch;
    default:
      return null;
  }
}
