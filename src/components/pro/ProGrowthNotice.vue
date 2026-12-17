<template>
  <ProDialog
    :cancel-label="t('pro.growth.close')"
    :max-width="520"
    :primary-label="t('pro.growth.cta')"
    hide-head
    @close="emit('close')"
    @primary="openSupport"
  >
    <div class="pro-dialog__body pro-achievement">
      <img :alt="t('pro.growth.title')" :src="sticker" class="pro-achievement__sticker">
      <div class="pro-achievement__title">{{ t('pro.growth.title') }}</div>
      <p v-for="(line, i) in lines" :key="i" class="pro-achievement__text">{{ line }}</p>
    </div>
  </ProDialog>
</template>

<script setup>
import {computed} from 'vue';
import {useI18n} from 'vue-i18n';
import ProDialog from '@/components/pro/dialogs/ProDialog.vue';
import {stickerFor} from '@/assets/images/pro/achievements';
import {PRO_GROWTH_NOTICE_KEYS, SUPPORT_BOT_URL} from '@/assets/constants/proConstants';
import {GROWTH_NOTICE_ID} from '@/utils/proAchievements';

// Уведомление о росте: после PRO_GROWTH_NOTICE_KEYS платных ключей один раз
// предлагаем написать в поддержку про более масштабный продукт. Не ачивка и не
// запрет: ключи выпускаются дальше, на полке не показывается. Тексты - в
// локалях под pro.growth.
const emit = defineEmits(['close']);

const {t, locale} = useI18n();

const sticker = computed(() => stickerFor(GROWTH_NOTICE_ID, locale.value));
const lines = computed(() => t('pro.growth.body', {n: PRO_GROWTH_NOTICE_KEYS}).split('\n').filter(Boolean));

const openSupport = () => {
  window.open(SUPPORT_BOT_URL, '_blank', 'noopener');
  emit('close');
};
</script>
