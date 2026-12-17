/**
 * Точка входа демо-сборки: подменяет бэкенд и вешает панель управления демо.
 * Подключается из main.js только при IS_DEMO.
 */

import {createApp} from 'vue';
import {DEMO_MODES, reloadDemo, resetDemo, writeDemoSettings} from './index';
import {installMockBackend} from './mockBackend';
import DemoPanel from './DemoPanel.vue';

/** Ctrl+Shift+R (Cmd+Shift+R на Mac) - «начать заново»: чистим всё и перезагружаем сами. */
function onHardReload(event) {
  const isR = event.code === 'KeyR' || event.key === 'r' || event.key === 'R' || event.key === 'к' || event.key === 'К';
  if (!isR || !event.shiftKey || !(event.ctrlKey || event.metaKey) || event.altKey) return;
  event.preventDefault();
  resetDemo();
  reloadDemo();
}

/** До первого запроса: бэкенд в браузере и вид кабинета из ?demo=pro|free|vip. */
export function installDemo() {
  const requested = new URLSearchParams(window.location.search).get('demo');
  if (DEMO_MODES.includes(requested)) writeDemoSettings({mode: requested});
  installMockBackend();
  window.addEventListener('keydown', onHardReload, true);
}

/** После монтирования приложения: отдельный корень Vue, чтобы не трогать #app. */
export function mountDemoPanel() {
  const el = document.createElement('div');
  el.id = 'demo-panel';
  document.body.appendChild(el);
  createApp(DemoPanel).mount(el);
}
