import {defineStore} from 'pinia';
import {ref} from 'vue';

export const useProKeysFilterStore = defineStore('proKeysFilter', () => {
  const filterText = ref('');
  // Метка ключа: all | free | paid (указана сумма продажи).
  const selectedKind = ref('all');
  const selectedStatus = ref('all');
  const selectedSort = ref('created');
  const view = ref('cards');
  // Точная выборка из рекомендации аналитики (список id) - снимается чипом в тулбаре.
  const keyIds = ref(null);
  // Подпись чипа выборки («новые за 30 дней» и т.п.).
  const keyIdsLabel = ref('');

  const reset = () => {
    filterText.value = '';
    selectedKind.value = 'all';
    selectedStatus.value = 'all';
    keyIds.value = null;
    keyIdsLabel.value = '';
  };

  /** Пресеты для диплинков из аналитики («Показать неактивные» и т.п.). */
  const applyPreset = ({kind = 'all', status = 'all', sort = 'created', text = '', viewMode = 'cards', ids = null, label = ''}) => {
    selectedKind.value = kind;
    selectedStatus.value = status;
    selectedSort.value = sort;
    filterText.value = text;
    view.value = viewMode;
    keyIds.value = ids;
    keyIdsLabel.value = label;
  };

  return {
    filterText,
    selectedKind,
    selectedStatus,
    selectedSort,
    view,
    keyIds,
    keyIdsLabel,
    reset,
    applyPreset,
  };
});
