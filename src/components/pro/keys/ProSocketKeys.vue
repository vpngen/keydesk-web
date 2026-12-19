<template>
  <section class="pro-socket">
    <div class="pro-socket__head">
      <div>
        <h2 class="pro-socket__title">{{ t('pro.socket.title') }} · {{ keys.length }}</h2>
        <p class="pro-socket__hint">{{ t('pro.socket.hint') }}</p>
      </div>
      <button class="pro-socket__get" type="button" @click="emit('get')">{{ t('pro.socket.get') }}</button>
    </div>

    <p v-if="error" class="pro-socket__failed">{{ t('pro.socket.failed') }}</p>

    <p v-else-if="!keys.length" class="pro-socket__empty">{{ t('pro.socket.empty') }}</p>

    <div v-else class="pro-socket__grid">
      <article v-for="(key, index) in keys" :key="key.id" class="pro-socket__card">
        <div class="pro-socket__card-top">
          <span :class="`pro-socket__kind--${key.kind}`" class="pro-socket__kind">{{ t(`pro.socket.kind.${key.kind}`) }}</span>
          <span v-if="key.expiresAt" class="pro-socket__until">{{ t('pro.socket.until', {date: formatDate(key.expiresAt)}) }}</span>
        </div>
        <div class="pro-socket__card-name">{{ t('pro.socket.card', {n: index + 1}) }}</div>
        <button class="pro-socket__show" type="button" @click="openKey(key, index)">{{ t('pro.socket.show') }}</button>
      </article>
    </div>

    <teleport to="body">
      <DialogVipConfig
        v-if="shown"
        :title="shown.title"
        :user-id="shown.id"
        :vip-config="shown.content"
        @close="shown = null"
      />
    </teleport>
  </section>
</template>

<script setup>
import {ref} from 'vue';
import {useI18n} from 'vue-i18n';
import DialogVipConfig from '@/components/dialogs/DialogVipConfig.vue';

// Сокет-ключи партнёра в PRO-раскладке: список приходит с узла
// (store/proKeys socketKeys), ключ показывается тем же диалогом, что VIP-ключ
// в обычной раскладке (ссылка на страницу ключа + QR). Выпуск нового ключа -
// в боте, кнопка «Получить ключ в боте» (emit get).
defineProps({
  keys: {
    type: Array,
    required: true,
  },
  error: {
    type: [Object, null],
    default: null,
  },
});

const emit = defineEmits(['get']);

const {t, locale} = useI18n();

const shown = ref(null);

const openKey = (key, index) => {
  shown.value = {id: key.id, content: key.content, title: t('pro.socket.card', {n: index + 1})};
};

const formatDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'ru-RU', {day: '2-digit', month: '2-digit', year: 'numeric'});
};
</script>
