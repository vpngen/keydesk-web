<template>
  <section class="pro-network">
    <div class="pro-network__head">
      <div>
        <h2 class="pro-network__title">{{ t('pro.network.title') }} · {{ keys.length }}</h2>
        <p class="pro-network__hint">{{ t('pro.network.hint') }}</p>
      </div>
      <button class="pro-network__get" type="button" @click="emit('get')">{{ t('pro.network.get') }}</button>
    </div>

    <p v-if="error" class="pro-network__failed">{{ t('pro.network.failed') }}</p>

    <p v-else-if="!keys.length" class="pro-network__empty">{{ t('pro.network.empty') }}</p>

    <div v-else class="pro-keys__grid pro-network__grid">
      <ProKeyCard
        v-for="card in cards"
        :key="card.id"
        :key-item="card"
        partner
        @copy="(k) => emit('copy', k)"
      />
    </div>
  </section>
</template>

<script setup>
import {computed} from 'vue';
import {useI18n} from 'vue-i18n';
import ProKeyCard from '@/components/pro/keys/ProKeyCard.vue';

// PRO-ключи партнёрской сети в той же карточке, что и ключи узла. Список
// приходит с узла (store/proKeys networkKeys); каждый ключ превращается в
// элемент карточки: ссылка на страницу ключа лежит в configs.link, так что
// блок доступа и копирование работают как у обычного ключа. Новый ключ
// выпускается в боте (emit get).
const props = defineProps({
  keys: {
    type: Array,
    required: true,
  },
  error: {
    type: [Object, null],
    default: null,
  },
});

const emit = defineEmits(['get', 'copy']);

const {t} = useI18n();

const cards = computed(() => props.keys.map((key, index) => ({
  id: `partner-${key.id}`,
  num: index + 1,
  user: '',
  name: t('pro.network.card', {kind: t(`pro.network.kind.${key.kind}`), n: index + 1}),
  note: '',
  configs: {link: key.content},
  proto: 'vless',
  sold: 0,
  off: false,
  lastVisit: null,
  gb: 100000,
  usedGb: null,
  createdAt: null,
  kind: key.kind,
  expiresAt: key.expiresAt,
  partner: true,
})));
</script>
