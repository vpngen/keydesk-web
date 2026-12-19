<template>
  <div class="pro-key-table">
    <div class="pro-key-table__inner">
      <div class="pro-key-table__head">
        <div class="pro-key-table__head-cell pro-key-table__head-cell--first">{{ t('pro.table.colKey') }}</div>
        <button class="pro-key-table__head-cell pro-key-table__head-cell--sortable pro-key-table__head-cell--name" type="button" @click="setSort('name')">
          {{ t('pro.table.colName') }} {{ arrow('name') }}
        </button>
        <div class="pro-key-table__head-cell">{{ t('pro.table.colKind') }}</div>
        <div class="pro-key-table__head-cell">{{ t('pro.table.colStatus') }}</div>
        <button class="pro-key-table__head-cell pro-key-table__head-cell--sortable" type="button" @click="setSort('created')">
          {{ t('pro.table.colIssued') }} {{ arrow('created') }}
        </button>
        <button class="pro-key-table__head-cell pro-key-table__head-cell--sortable" type="button" @click="setSort('last')">
          {{ t('pro.table.colLast') }} {{ arrow('last') }}
        </button>
        <button class="pro-key-table__head-cell pro-key-table__head-cell--sortable pro-key-table__head-cell--right" type="button" @click="setSort('traffic')">
          {{ t('pro.table.colTraffic') }} {{ arrow('traffic') }}
        </button>
        <button class="pro-key-table__head-cell pro-key-table__head-cell--sortable pro-key-table__head-cell--right" type="button" @click="setSort('sold')">
          {{ t('pro.table.colSold') }} {{ arrow('sold') }}
        </button>
        <div class="pro-key-table__head-cell pro-key-table__head-cell--center pro-key-table__head-cell--actions">{{ t('pro.table.colActions') }}</div>
      </div>
      <ProKeyTableRow
        v-for="key in keys"
        :key="key.id"
        :expanded="expandedId === key.id"
        :key-item="key"
        :menu-open="openMenuId === key.id"
        :partner="key.partner === true"
        @close-menu="closeMenu"
        @copy="(k) => emit('copy', k)"
        @open-confirm="(k, kind) => emit('open-confirm', k, kind)"
          @open-name="(k) => emit('open-name', k)"
        @open-note="(k) => emit('open-note', k)"
        @open-sold="(k) => emit('open-sold', k)"
        @toggle-expand="toggleExpand"
        @toggle-menu="(id) => emit('toggle-menu', id)"
      />
      <div class="pro-key-table__footer">
        <div>{{ countsLine }}</div>
        <div>{{ t('pro.table.pageOf', {page: 1, total: 1}) }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import {computed, ref} from 'vue';
import {storeToRefs} from 'pinia';
import {useI18n} from 'vue-i18n';
import ProKeyTableRow from '@/components/pro/keys/ProKeyTableRow.vue';
import {useProKeysStore} from '@/store/proKeys';
import {useProKeysFilterStore} from '@/store/proKeysFilter';

const props = defineProps({
  keys: {
    type: Array,
    required: true,
  },
  openMenuId: {
    type: [String, null],
    default: null,
  },
});

const emit = defineEmits([
  'copy', 'restore', 'toggle-menu',
  'open-sold', 'open-name', 'open-note', 'open-confirm',
]);

const {t} = useI18n();
const proKeysStore = useProKeysStore();
const filterStore = useProKeysFilterStore();
const {keysList} = storeToRefs(proKeysStore);
const {selectedSort} = storeToRefs(filterStore);

const expandedId = ref(null);

// В таблице - только результат выборки; общие числа по тарифам - в подвале страницы.
const countsLine = computed(() => t('pro.table.found', {
  filtered: props.keys.length,
  total: keysList.value.length,
}));

// Стрелка показывает реальное направление сортировки (см. filteredKeys в ProKeys).
const DIRECTION = {created: '↓', last: '↓', name: '↑', traffic: '↓', sold: '↓'};
const arrow = (sort) => (selectedSort.value === sort ? DIRECTION[sort] || '↓' : '↕');

const setSort = (sort) => {
  selectedSort.value = sort;
};

const toggleExpand = (id) => {
  expandedId.value = expandedId.value === id ? null : id;
};

const closeMenu = (key) => {
  if (props.openMenuId === key.id) {
    emit('toggle-menu', key.id);
  }
};
</script>
