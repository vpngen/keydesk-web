<template>
  <span ref="wrap" class="pro-analytics__hint-wrap" @mouseenter="hovered = true" @mouseleave="hovered = false">
    <button
      ref="trigger"
      :aria-expanded="isOpen"
      :aria-label="text"
      class="pro-analytics__hint"
      type="button"
      @blur="unpin"
      @click.stop="toggle"
      @keydown.esc="unpin"
    >
      ?
    </button>
    <span v-if="isOpen" :class="{'pro-analytics__hint-bubble--left': alignLeft}" class="pro-analytics__hint-bubble" role="tooltip">{{ text }}</span>
  </span>
</template>

<script setup>
import {computed, onBeforeUnmount, ref, watch} from 'vue';

// «?» с подсказкой у заголовков блоков, карточек и строк аналитики. Пузырь
// показывается по наведению и по клику/тапу: клик закрепляет, Esc, уход фокуса
// или нажатие мимо закрывают, закреплённой бывает только одна. Встаёт под
// знаком, у правого края экрана прижимается справа, чтобы не вылезать за окно.
const props = defineProps({
  text: {
    type: String,
    required: true,
  },
});

const BUBBLE_WIDTH = 280;

// Закрытие сейчас закреплённой подсказки (одна на страницу).
let closeActive = null;

const wrap = ref(null);
const trigger = ref(null);
const hovered = ref(false);
const pinned = ref(false);
const alignLeft = ref(false);

const isOpen = computed(() => hovered.value || pinned.value);

const onDocumentDown = (event) => {
  if (!wrap.value?.contains(event.target)) unpin();
};

function unpin() {
  if (!pinned.value) return;
  pinned.value = false;
  if (closeActive === unpin) closeActive = null;
  document.removeEventListener('pointerdown', onDocumentDown, true);
}

function pin() {
  if (closeActive && closeActive !== unpin) closeActive();
  pinned.value = true;
  closeActive = unpin;
  document.addEventListener('pointerdown', onDocumentDown, true);
}

const toggle = () => (pinned.value ? unpin() : pin());

watch(isOpen, (open) => {
  if (!open || !trigger.value) return;
  const rect = trigger.value.getBoundingClientRect();
  alignLeft.value = rect.left + BUBBLE_WIDTH > window.innerWidth;
});

onBeforeUnmount(unpin);
</script>
