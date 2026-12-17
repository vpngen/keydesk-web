<template>
  <div class="pro-analytics__advice pro-ach-shelf">
    <div class="pro-analytics__advice-header">
      <div class="pro-analytics__advice-title">{{ t('pro.achievements.shelf.title') }}</div>
      <div class="pro-analytics__advice-rule"></div>
      <div class="pro-analytics__advice-sub">{{ t('pro.achievements.shelf.count', {n: unlockedCount, total: ids.length}) }}</div>
    </div>
    <div class="pro-ach-shelf__grid">
      <button
        v-for="id in ids"
        :key="id"
        :aria-label="labelFor(id)"
        :class="{'pro-ach-shelf__tile--unlocked': store.has(id)}"
        :disabled="!store.has(id)"
        class="pro-ach-shelf__tile"
        type="button"
        @click="store.preview(id)"
      >
        <img :src="stickerFor(id, locale)" alt="" class="pro-ach-shelf__sticker">
        <div class="pro-ach-shelf__name">{{ t(`pro.achievements.${id}.title`) }}</div>
        <div class="pro-ach-shelf__state">{{ stateFor(id) }}</div>
      </button>
    </div>
  </div>
</template>

<script setup>
import {computed} from 'vue';
import {useI18n} from 'vue-i18n';
import {useProAchievementsStore} from '@/store/proAchievements';
import {ACHIEVEMENT_IDS} from '@/utils/proAchievements';
import {stickerFor} from '@/assets/images/pro/achievements';

// Полка ачивок внизу аналитики: все стикеры сразу, закрытые затемнены, открытые
// в цвете на подложке. Клик по открытой показывает ту же карточку, что и при
// получении, через очередь стора (preview не трогает флаги).
const ids = ACHIEVEMENT_IDS;
const store = useProAchievementsStore();
const {t, locale} = useI18n();

const unlockedCount = computed(() => ids.filter((id) => store.has(id)).length);

const dateFor = (id) => {
  const date = store.unlocked[id] ? new Date(store.unlocked[id]) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(locale.value, {day: '2-digit', month: '2-digit', year: 'numeric'});
};

const stateFor = (id) => (store.has(id)
  ? t('pro.achievements.shelf.unlocked', {date: dateFor(id)})
  : t('pro.achievements.shelf.locked'));

const labelFor = (id) => `${t(`pro.achievements.${id}.title`)} - ${stateFor(id)}`;
</script>
