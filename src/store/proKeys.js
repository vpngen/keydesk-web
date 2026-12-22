import {defineStore} from 'pinia';
import {computed, ref} from 'vue';
import * as proApi from '@/api/pro';
import {paidKeys} from '@/utils/proKeys';

export const useProKeysStore = defineStore('proKeys', () => {
  const keysList = ref([]);
  const brigadierName = ref('');
  const brigadeName = ref('');
  const isLoaded = ref(false);
  // Последняя ошибка загрузки списка (null, когда всё хорошо): ProKeys
  // показывает её вместо пустой ключницы и даёт повторить.
  const loadError = ref(null);
  // Выбор протокола/формата на карточке живет здесь, чтобы переживать
  // переключение карточки⇄таблица (как в макете).
  const protoByKey = ref({});
  const formatByKey = ref({});
  let nextNum = 40;

  // PRO-ключи партнёра (PRO): отдельный список, опрашивается узлом.
  const networkKeys = ref([]);
  const networkKeysError = ref(null);

  const paidCount = computed(() => paidKeys(keysList.value).length);
  const freeCount = computed(() => keysList.value.length - paidCount.value);

  const mergeKey = (id, fields) => {
    keysList.value = keysList.value.map((k) => (k.id === id ? {...k, ...fields} : k));
  };

  const fetchKeys = async () => {
    loadError.value = null;
    try {
      const data = await proApi.fetchProKeys();
      keysList.value = data.keys;
      brigadierName.value = data.brigadierName || '';
      brigadeName.value = data.brigadeName || '';
      isLoaded.value = true;
      nextNum = keysList.value.reduce((m, k) => Math.max(m, k.num + 1), nextNum);
    } catch (error) {
      console.error(error);
      loadError.value = error;
      throw error;
    }
  };

  /** PRO-ключи партнёра: ошибка не ломает ключницу, список остаётся прежним. */
  const fetchNetworkKeys = async () => {
    try {
      networkKeys.value = await proApi.fetchProNetworkKeys();
      networkKeysError.value = null;
    } catch (error) {
      networkKeysError.value = error;
    }
  };

  /** Новый ключ. Реальный режим: POST /user (+ атрибуты, если заданы). */
  const createKey = async (payload) => {
    const num = nextNum;
    nextNum += 1;
    const localKey = {
      id: `local-${num}`,
      num,
      user: `user-0${num}`,
      name: payload.name || '',
      note: payload.note || '',
      proto: payload.proto || 'vless',
      sold: payload.sold || 0,
      off: false,
      lastVisit: null,
      gb: 0,
      // Дата выпуска: по ней мок-аналитика считает «новых за период».
      createdAt: new Date().toISOString(),
    };
    const key = await proApi.createProKey(payload, localKey) || localKey;
    keysList.value = keysList.value.concat([key]);
    return key;
  };

  /**
   * Новый PRO-ключ сети через узел и министерство. Возвращает ответ министерства;
   * при успехе список обновляется сразу и ещё дважды с паузой, пока партнёр
   * не отдаст новый ключ в списке (обычно секунды).
   */
  const issueNetworkKey = async (kind) => {
    const answer = await proApi.issueProNetworkKey(kind);
    if (answer.status === 'issued' || answer.status === 'duplicate_request') {
      await fetchNetworkKeys();
      [3000, 8000].forEach((ms) => setTimeout(() => fetchNetworkKeys(), ms));
    } else if (answer.status === 'queued') {
      // в очереди на узле: министерство забирает запрос раз в 10 с, ключ приходит за 10-25 с
      [6000, 12000, 18000, 26000, 40000].forEach((ms) => setTimeout(() => fetchNetworkKeys(), ms));
    }
    return answer;
  };

  /** Название / «продал за» PRO-ключа сети (хранит узел); в списке обновляем сразу. */
  const patchNetworkKeyMeta = async (id, fields) => {
    await proApi.patchProNetworkKeyMeta(id, fields);
    networkKeys.value = networkKeys.value.map((k) => (k.id === id ? {...k, ...fields} : k));
  };

  /**
   * Выключить PRO-ключ сети у партнёра (решение 39): узел ставит запрос
   * министерству; ключ сразу помечаем «выключается» и через несколько секунд
   * он сам уйдёт из списка при обновлении.
   */
  const revokeNetworkKey = async (id) => {
    const answer = await proApi.revokeProNetworkKey(id);
    if (answer?.code >= 200 && answer?.code < 300) {
      const at = new Date().toISOString();
      networkKeys.value = networkKeys.value.map((k) => (k.id === id ? {...k, revokeRequestedAt: at} : k));
      [4000, 10000, 20000].forEach((ms) => setTimeout(() => fetchNetworkKeys(), ms));
    }
    return answer;
  };

  /** Название / комментарий / «продал за». */
  const patchKeyMeta = async (id, fields) => {
    await proApi.patchProKeyMeta(id, fields);
    mergeKey(id, fields);
  };

  /** Деактивация/включение. */
  const setKeyOff = async (id, off) => {
    await proApi.setProKeyOff(id, off);
    mergeKey(id, {off});
  };

  const removeKey = async (id) => {
    await proApi.deleteProKey(id);
    keysList.value = keysList.value.filter((k) => k.id !== id);
  };

  const setKeyProto = (id, proto) => {
    protoByKey.value = {...protoByKey.value, [id]: proto};
  };

  const setKeyFormat = (id, format) => {
    formatByKey.value = {...formatByKey.value, [id]: format};
  };

  return {
    keysList,
    brigadierName,
    brigadeName,
    isLoaded,
    loadError,
    protoByKey,
    formatByKey,
    paidCount,
    freeCount,
    fetchKeys,
    createKey,
    networkKeys,
    networkKeysError,
    fetchNetworkKeys,
    issueNetworkKey,
    patchKeyMeta,
    patchNetworkKeyMeta,
    revokeNetworkKey,
    setKeyOff,
    removeKey,
    setKeyProto,
    setKeyFormat,
  };
});
