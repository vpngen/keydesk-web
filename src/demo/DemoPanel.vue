<template>
  <div :class="{'demo-panel--open': isOpen}" class="demo-panel">
    <button class="demo-panel__toggle" type="button" @click="isOpen = !isOpen">
      {{ isOpen ? 'Скрыть демо-панель' : 'Демо-панель' }}
    </button>

    <div v-if="isOpen" class="demo-panel__body">
      <p class="demo-panel__note">
        Это демо-файл: бэкенда нет, все данные ненастоящие и живут только в этом браузере.
        Панель в настоящем кейдеске отсутствует. Начать заново: Ctrl+Shift+R (на Mac Cmd+Shift+R).
      </p>

      <section class="demo-panel__section">
        <h3 class="demo-panel__title">Вид кабинета</h3>
        <div class="demo-panel__row">
          <button
            v-for="m in modes"
            :key="m.value"
            :class="{'demo-panel__button--active': settings.mode === m.value}"
            class="demo-panel__button"
            type="button"
            @click="setMode(m.value)"
          >
            {{ m.label }}
          </button>
        </div>
      </section>

      <template v-if="settings.mode === 'pro'">
        <section class="demo-panel__section">
          <h3 class="demo-panel__title">Бригада</h3>
          <div class="demo-panel__row">
            <button
              :class="{'demo-panel__button--active': !settings.empty}"
              class="demo-panel__button"
              type="button"
              @click="setBrigade(false)"
            >
              16 ключей из макета
            </button>
            <button
              :class="{'demo-panel__button--active': settings.empty}"
              class="demo-panel__button"
              type="button"
              @click="setBrigade(true)"
            >
              Пустая, с нуля
            </button>
          </div>
          <p class="demo-panel__hint">Смена бригады стирает выпущенные в демо ключи и полученные ачивки.</p>
        </section>

        <section class="demo-panel__section">
          <h3 class="demo-panel__title">Ачивки</h3>
          <div class="demo-panel__row">
            <button class="demo-panel__button" type="button" @click="achievements('all')">Показать все карточки</button>
            <button class="demo-panel__button" type="button" @click="achievements('growth_100')">Уведомление «100 ключей»</button>
            <button class="demo-panel__button" type="button" @click="achievements('reset')">Сбросить ачивки</button>
          </div>
          <p class="demo-panel__hint">
            Ачивки приходят по событиям: выпусти платный ключ, впиши «продал за», доведи до 5 и 10 платных.
            Ключи из макета не считаются, только выпущенные здесь. Полка со всеми ачивками - внизу
            страницы «Аналитика».
          </p>
        </section>

        <section class="demo-panel__section">
          <h3 class="demo-panel__title">Экономика</h3>
          <label class="demo-panel__field">
            <span>Подписка PRO, € в месяц</span>
            <input v-model.number="subscription" class="demo-panel__input" min="0" step="1" type="number">
            <button class="demo-panel__button" type="button" @click="applySubscription">Применить</button>
          </label>
          <p class="demo-panel__hint">От неё считаются ачивки «окупилось наполовину», «окупилось» и «в плюсе».</p>
          <div class="demo-panel__row">
            <span class="demo-panel__label">Подписка PRO (баннер):</span>
            <button
              v-for="b in proStates"
              :key="b.value"
              :class="{'demo-panel__button--active': settings.proState === b.value}"
              class="demo-panel__button"
              type="button"
              @click="setProState(b.value)"
            >
              {{ b.label }}
            </button>
          </div>
        </section>

        <section class="demo-panel__section">
          <h3 class="demo-panel__title">Страницы</h3>
          <div class="demo-panel__row">
            <a class="demo-panel__button" href="#/">Ключи</a>
            <a class="demo-panel__button" href="#/analytics">Аналитика</a>
            <a class="demo-panel__button" href="#/help">Справка</a>
            <a class="demo-panel__button" href="#/notifications">Уведомления</a>
            <button class="demo-panel__button" type="button" @click="showTour">Показать тур снова</button>
          </div>
        </section>
      </template>

      <section class="demo-panel__section">
        <div class="demo-panel__row">
          <button class="demo-panel__button demo-panel__button--danger" type="button" @click="resetAll">
            Сбросить всё (как первый вход)
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
// Панель управления демо-сборкой. Только для dist-demo/keydesk-demo.html:
// вне demo-режима не собирается. Тексты здесь намеренно не в локалях -
// это не интерфейс продукта, а инструмент показа.
import {computed, ref} from 'vue';
import {readDemoSettings, reloadDemo, resetDemo, writeDemoSettings} from './index';

const OVERRIDES_KEY = 'proMockOverrides';
const ACHIEVEMENTS_KEY = 'proAchievements.v1';
const TOUR_SEEN_KEY = 'isProTourSeen';

const modes = [
  {value: 'pro', label: 'PRO'},
  {value: 'free', label: 'Обычный'},
  {value: 'vip', label: 'VIP'},
];

// Состояние подписки из токена (pro_state) - в демо задаётся здесь.
const proStates = [
  {value: 'trial', label: 'пробный период'},
  {value: 'paid', label: 'оплачена'},
  {value: 'expired', label: 'закончилась'},
];

const isOpen = ref(false);
const settings = ref(readDemoSettings());
const subscription = ref(settings.value.subscription);

const readOverrides = () => {
  try {
    return JSON.parse(localStorage.getItem(OVERRIDES_KEY)) || {};
  } catch {
    return {};
  }
};

const remove = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
};

const reload = reloadDemo;

const setMode = (mode) => {
  writeDemoSettings({mode});
  reload();
};

const setBrigade = (empty) => {
  writeDemoSettings({empty});
  remove(OVERRIDES_KEY);
  remove(ACHIEVEMENTS_KEY);
  reload();
};

const achievements = (knob) => {
  writeDemoSettings({proAch: knob});
  reload(window.location.hash || '#/');
};

const applySubscription = () => {
  writeDemoSettings({subscription: Number(subscription.value) || 0});
  reload(window.location.hash || '#/');
};

const setProState = (proState) => {
  writeDemoSettings({proState});
  reload(window.location.hash || '#/');
};

const showTour = () => {
  remove(TOUR_SEEN_KEY);
  reload();
};

const resetAll = () => {
  resetDemo();
  reload();
};
</script>

<style scoped>
.demo-panel {
	position: fixed;
	right: 12px;
	bottom: 12px;
	z-index: 10000;
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	max-width: min(420px, calc(100vw - 24px));
	font: 13px/1.4 -apple-system, "Segoe UI", "Roboto", "Arial", sans-serif;
	color: #211e19;
	gap: 8px;
}

.demo-panel__toggle {
	border: 2px solid #211e19;
	border-radius: 999px;
	padding: 8px 12px;
	box-shadow: 3px 3px 0 rgba(33, 30, 25, 0.25);
	font: inherit;
	font-weight: 700;
	color: #211e19;
	background: #ffd84a;
	cursor: pointer;
}

.demo-panel__body {
	overflow: auto;
	border: 2px solid #211e19;
	border-radius: 12px;
	padding: 12px 14px;
	width: 100%;
	max-height: calc(100vh - 80px);
	box-shadow: 4px 4px 0 rgba(33, 30, 25, 0.25);
	background: #fffdf7;
}

.demo-panel__note {
	margin: 0 0 10px;
	border-radius: 8px;
	padding: 8px 10px;
	font-size: 12px;
	background: #ffe9a8;
}

.demo-panel__section + .demo-panel__section {
	margin-top: 12px;
	border-top: 1px dashed rgba(33, 30, 25, 0.35);
	padding-top: 10px;
}

.demo-panel__title {
	margin: 0 0 6px;
	font-weight: 700;
	font-size: 12px;
	letter-spacing: 0.04em;
	text-transform: uppercase;
}

.demo-panel__row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	margin-top: 6px;
	gap: 6px;
}

.demo-panel__label {
	margin-right: 2px;
	opacity: 0.75;
}

.demo-panel__button {
	border: 1.5px solid #211e19;
	border-radius: 8px;
	padding: 5px 10px;
	font: inherit;
	text-decoration: none;
	color: #211e19;
	background: #fff;
	cursor: pointer;
}

.demo-panel__button:hover {
	background: #f3efe4;
}

.demo-panel__button--active {
	color: #fffdf7;
	background: #211e19;
}

.demo-panel__button--danger {
	border-color: #b3261e;
	color: #b3261e;
}

.demo-panel__field {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
}

.demo-panel__input {
	border: 1.5px solid #211e19;
	border-radius: 8px;
	padding: 4px 6px;
	width: 72px;
	font: inherit;
}

.demo-panel__hint {
	margin: 6px 0 0;
	font-size: 12px;
	opacity: 0.75;
}
</style>
