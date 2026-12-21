<template>
  <div class="pro-keys">
    <div class="pro-keys__greeting">
      <h1 class="pro-keys__headline">{{ t('pro.header.greeting', {name: brigadierName || t('pro.header.brigadier')}) }}</h1>
      <div class="pro-keys__subline">
        <template v-if="brigadeName">{{ t('pro.header.brigade', {name: brigadeName}) }} · </template>{{ t('pro.plurals.keys', keysList.length + networkKeys.length) }}
      </div>
    </div>

    <ProSubscriptionBanner/>

    <div v-if="loadError" class="pro-analytics__failed">
      <span>{{ t('pro.loadFailed') }}</span>
      <button class="pro-empty__cta" type="button" @click="retry">{{ t('pro.retry') }}</button>
    </div>

    <ProKeysToolbar v-if="!loadError" @create="openCreate"/>

    <ProKeyCardsList
      v-if="view === 'cards' && displayKeys.length"
      :keys="displayKeys"
      :open-menu-id="openMenuId"
      @copy="copyKey"
      @open-confirm="openConfirm"
      @open-name="openName"
      @open-note="openNote"
      @open-sold="openSold"
      @restore="restoreKey"
      @toggle-menu="toggleMenu"
    />

    <ProKeysTable
      v-if="view === 'table' && displayKeys.length"
      :keys="displayKeys"
      :open-menu-id="openMenuId"
      @copy="copyKey"
      @open-confirm="openConfirm"
      @open-name="openName"
      @open-note="openNote"
      @open-sold="openSold"
      @restore="restoreKey"
      @toggle-menu="toggleMenu"
    />

    <ProKeysEmpty
      v-if="isLoaded && !displayKeys.length"
      :has-keys="keysList.length > 0"
      :has-search="Boolean(filterText.trim())"
      :paid-filter="selectedKind === 'paid'"
      @clear-filters="clearFilters"
      @clear-search="filterStore.filterText = ''"
      @create="openCreate"
    />

    <ProPhotoStrip/>

    <div v-if="displayKeys.length" class="pro-keys__footer">
      <div>{{ countsLine }}</div>
      <div>VPN Generator · {{ new Date().getFullYear() }}</div>
    </div>
  </div>

  <teleport to="#app">
    <ProDialogKeyKind
      v-if="showDialogKind"
      :tiers="kindTiers"
      @close="closeKind"
      @free="chooseFree"
      @pro="chooseNetwork"
    />
    <ProDialogCreateKey
      v-if="showDialogCreate"
      @close="closeCreate"
      @goto="gotoKey"
    />
    <ProDialogName
      v-if="showDialogName && dialogKey"
      :key-item="dialogKey"
      @close="showDialogName = false"
      @save="saveName"
    />
    <ProDialogNote
      v-if="showDialogNote && dialogKey"
      :key-item="dialogKey"
      @close="showDialogNote = false"
      @save="saveNote"
    />
    <ProDialogSold
      v-if="showDialogSold && dialogKey"
      :key-item="dialogKey"
      @close="showDialogSold = false"
      @save="saveSold"
    />
    <ProDialogConfirm
      v-if="showDialogConfirm && dialogKey"
      :key-item="dialogKey"
      :kind="confirmKind"
      @close="showDialogConfirm = false"
      @confirm="confirmAction"
    />
  </teleport>
</template>

<script setup>
import {computed, nextTick, onMounted, onUnmounted, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {storeToRefs} from 'pinia';
import {useI18n} from 'vue-i18n';
import ProSubscriptionBanner from '@/components/pro/keys/ProSubscriptionBanner.vue';
import ProKeysToolbar from '@/components/pro/keys/ProKeysToolbar.vue';
import ProKeyCardsList from '@/components/pro/keys/ProKeyCardsList.vue';
import ProKeysTable from '@/components/pro/keys/ProKeysTable.vue';
import ProKeysEmpty from '@/components/pro/keys/ProKeysEmpty.vue';
import ProPhotoStrip from '@/components/pro/keys/ProPhotoStrip.vue';
import ProDialogKeyKind from '@/components/pro/dialogs/ProDialogKeyKind.vue';
import ProDialogCreateKey from '@/components/pro/dialogs/ProDialogCreateKey.vue';
import ProDialogName from '@/components/pro/dialogs/ProDialogName.vue';
import ProDialogNote from '@/components/pro/dialogs/ProDialogNote.vue';
import ProDialogSold from '@/components/pro/dialogs/ProDialogSold.vue';
import ProDialogConfirm from '@/components/pro/dialogs/ProDialogConfirm.vue';
import {useProKeysStore} from '@/store/proKeys';
import {networkKeyCard} from '@/utils/proNetworkKeys';
import {useProKeysFilterStore} from '@/store/proKeysFilter';
import {useProToastStore} from '@/store/proToast';
import {useProfileStore} from '@/store/profile';
import {useProSubscription} from '@/composables/useProSubscription';
import {GENERATOR_BOT_URL} from '@/assets/constants/proConstants';
import {statusOf, isPaid, accessString, availableProtos, defaultFormat, isInactive30} from '@/utils/proKeys';
import {daysSinceVisit} from '@/utils/proFormat';

const {t} = useI18n();
const route = useRoute();
const router = useRouter();
const proKeysStore = useProKeysStore();
const filterStore = useProKeysFilterStore();
const toastStore = useProToastStore();

const {keysList, brigadierName, brigadeName, isLoaded, loadError, freeCount, paidCount, protoByKey, formatByKey, networkKeys} = storeToRefs(proKeysStore);
const {uuid: brigadeRef} = storeToRefs(useProfileStore());

// Запасной путь: deep link в бота с id бригады из токена и видом ключа, бот
// выпускает через министерство (PRO_STATE_TRIAL.md 8.8).
const openNetworkBot = (kind) => {
  const ref = brigadeRef.value ? `prokey_${brigadeRef.value}_${kind}` : 'prokey';
  window.open(`${GENERATOR_BOT_URL}?start=${ref}`, '_blank');
};

// Основной путь: узел сам несёт запрос в министерство (PRO_STATE_TRIAL.md 10),
// ключ появляется в списке за секунды. Без помощника на узле или без сети до
// министерства - в бота, как раньше. Список обновляется раз в 10 с.
const {state: proState} = useProSubscription();
const issuing = ref(false);

const requestNetworkKey = async (kind) => {
  if (issuing.value) return;
  issuing.value = true;
  try {
    const answer = await proKeysStore.issueNetworkKey(kind);
    const kindName = t(`pro.network.kind.${kind}`);
    switch (answer.status) {
      case 'issued':
      case 'duplicate_request':
      case 'queued':
        toastStore.show(t('pro.network.issue.issued', {kind: kindName}));
        break;
      case 'already_queued':
        toastStore.show(t('pro.network.issue.alreadyQueued'));
        break;
      case 'not_paid':
        toastStore.show(t('pro.network.issue.notPaid'));
        break;
      case 'rate_limited': {
        const until = answer.until ? new Date(answer.until) : null;
        toastStore.show(until && !Number.isNaN(until.getTime())
          ? t('pro.network.issue.rateLimitedUntil', {time: until.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})})
          : t('pro.network.issue.rateLimited'));
        break;
      }
      case 'cap_reached':
        toastStore.show(t('pro.network.issue.cap'));
        break;
      case 'issuer_off':
      case 'ministry_unreachable':
      case 'partner_off':
      case 'unreachable':
        toastStore.show(t('pro.network.issue.fallback'));
        openNetworkBot(kind);
        break;
      default:
        toastStore.show(t('pro.network.issue.failed'));
    }
  } finally {
    issuing.value = false;
  }
};

let networkTimer = null;

onMounted(() => {
  proKeysStore.fetchNetworkKeys();
  networkTimer = setInterval(() => proKeysStore.fetchNetworkKeys(), 10000);
});

onUnmounted(() => {
  if (networkTimer) clearInterval(networkTimer);
  networkTimer = null;
});
const {filterText, selectedKind, selectedStatus, selectedSort, view, keyIds} = storeToRefs(filterStore);

const openMenuId = ref(null);
const dialogKey = ref(null);
const confirmKind = ref('off');

const showDialogCreate = ref(false);
const showDialogName = ref(false);
const showDialogNote = ref(false);
const showDialogSold = ref(false);
const showDialogConfirm = ref(false);

// Список не загрузился (узел не ответил): баннер с ошибкой и повтор.
const retry = async () => {
  try {
    await proKeysStore.fetchKeys();
  } catch {
    /* ошибка уже в loadError */
  }
};

// Новые - по дате создания (новые сверху); без даты - в конец.
const createdTs = (k) => (k.createdAt ? new Date(k.createdAt).getTime() || 0 : 0);

const filteredKeys = computed(() => {
  const q = filterText.value.trim().toLowerCase();
  const list = keysList.value.filter((k) => {
    if (q
      && !(k.name || '').toLowerCase().includes(q)
      && !(k.note || '').toLowerCase().includes(q)
      && !k.user.includes(q)) return false;
    if (keyIds.value && !keyIds.value.includes(k.id)) return false;
    if (selectedKind.value === 'paid' && !isPaid(k)) return false;
    if (selectedKind.value === 'free' && isPaid(k)) return false;
    // PRO Basic / PRO Unlim - виды ключей PRO-сети, ключей узла среди них нет.
    if (selectedKind.value === 'basic' || selectedKind.value === 'unlim') return false;
    // «нет подключений 30+ дней» - не статус ключа, а выборка аналитики.
    if (selectedStatus.value === 'inactive') return isInactive30(k);
    if (selectedStatus.value !== 'all' && statusOf(k) !== selectedStatus.value) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    if (selectedSort.value === 'name') return (a.name || '￿').localeCompare(b.name || '￿');
    if (selectedSort.value === 'traffic') return b.gb - a.gb;
    if (selectedSort.value === 'sold') return (b.sold || 0) - (a.sold || 0);
    if (selectedSort.value === 'last') return daysSinceVisit(a.lastVisit) - daysSinceVisit(b.lastVisit);
    return createdTs(b) - createdTs(a);
  });
});

// Подвал страницы: числа по всей ключнице, явно подписанные как общие.
// PRO-ключи партнёрской сети в общей сетке, всегда первыми (как VIP-ключи в
// обычной раскладке). Поиск - по названию и виду, фильтр типа - по виду,
// статус у них всегда «работает»; выборка аналитики по id их не содержит.
const networkCards = computed(() => networkKeys.value.map((key, index) => networkKeyCard(key, index, t)));

const visibleNetworkCards = computed(() => {
  if (keyIds.value) return [];
  if (selectedKind.value === 'free') return [];
  if (selectedStatus.value !== 'all' && selectedStatus.value !== 'ok') return [];
  const q = filterText.value.trim().toLowerCase();
  return networkCards.value.filter((c) => {
    if (selectedKind.value === 'paid' && !c.sold) return false;
    if ((selectedKind.value === 'basic' || selectedKind.value === 'unlim') && c.kind !== selectedKind.value) return false;
    return !q || c.name.toLowerCase().includes(q) || c.defaultName.toLowerCase().includes(q) || c.kind.includes(q);
  });
});

const displayKeys = computed(() => [...visibleNetworkCards.value, ...filteredKeys.value]);

const countsLine = computed(() => t('pro.table.allKeys', {
  total: keysList.value.length + networkKeys.value.length,
  free: freeCount.value,
  pro: paidCount.value + networkKeys.value.filter((k) => k.sold > 0).length,
}));

const toggleMenu = (id) => {
  openMenuId.value = openMenuId.value === id ? null : id;
};

const withKey = (show) => (key) => {
  dialogKey.value = key;
  openMenuId.value = null;
  show.value = true;
};

const openSold = withKey(showDialogSold);
const openName = withKey(showDialogName);
const openNote = withKey(showDialogNote);

const openConfirm = (key, kind) => {
  dialogKey.value = key;
  confirmKind.value = kind;
  openMenuId.value = null;
  showDialogConfirm.value = true;
};

// «+ Новый ключ» и пустое состояние: сначала «Какой ключ выдаём?». Free идёт в
// мастер ключа узла, PRO Basic / Unlim уходят в бота с видом ключа.
const showDialogKind = ref(false);
const kindTiers = ref(['free', 'basic', 'unlim']);

// В триале лишних PRO-ключей нет (только три включённых), виды PRO в выборе
// не показываем; решение про триал открыто (PRO_STATE_TRIAL.md 8.13).
const openCreate = () => {
  openMenuId.value = null;
  kindTiers.value = proState.value === 'trial' ? ['free'] : ['free', 'basic', 'unlim'];
  showDialogKind.value = true;
};

const closeKind = () => {
  showDialogKind.value = false;
};

const chooseFree = () => {
  closeKind();
  showDialogCreate.value = true;
};

const chooseNetwork = (kind) => {
  closeKind();
  requestNetworkKey(kind);
};

const closeCreate = () => {
  showDialogCreate.value = false;
};

// Диплинк «создать ключ» (пустое состояние аналитики): открыть мастер и убрать
// параметр из адреса, чтобы он не срабатывал при каждом возврате.
onMounted(() => {
  if (route.query.create !== '1') return;
  const {create, ...rest} = route.query;
  router.replace({path: route.path, query: rest});
  openCreate();
});

// «Перейти к ключу»: закрыть диалог, снять поиск/фильтры, которые прячут
// новый ключ (вид карточки⇄таблица сохраняем), проскроллить и подсветить.
const gotoKey = async (key) => {
  closeCreate();
  if (!key) return;
  if (!filteredKeys.value.some((k) => k.id === key.id)) {
    filterStore.reset();
  }
  await nextTick();
  const el = document.querySelector(`[data-key-id="${key.id}"]`);
  if (!el) return;
  const flashClass = el.classList.contains('pro-key-table__row') ? 'pro-key-table__row--flash' : 'pro-key-card--flash';
  el.scrollIntoView({behavior: 'smooth', block: 'center'});
  el.classList.add(flashClass);
  setTimeout(() => el.classList.remove(flashClass), 2500);
};

const clearFilters = () => {
  filterStore.reset();
};

// Ключ в тостах: «Название» (системный псевдоним), без названия - только псевдоним.
const keyRefOf = (key) => (key.name ? t('pro.toasts.keyRef', {name: key.name, user: key.user}) : key.user);

const copyKey = async (key) => {
  const protos = availableProtos(key);
  let proto = protoByKey.value[key.id] || key.proto;
  if (protos && !protos.includes(proto)) [proto] = protos;
  const format = formatByKey.value[key.id] || defaultFormat(key);
  const value = accessString(key, proto, format);
  if (!value) {
    toastStore.show(t('pro.toasts.noStoredKey'));
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    /* клипборд недоступен (http/permissions) — тост все равно показываем */
  }
  const protoName = t(`pro.protocols.${proto}`);
  toastStore.show(format === 'key'
    ? t('pro.toasts.copiedKey', {proto: protoName, user: keyRefOf(key)})
    : t('pro.toasts.copiedLink', {proto: protoName, user: keyRefOf(key)}));
};

const restoreKey = async (key) => {
  await proKeysStore.setKeyOff(key.id, false);
  toastStore.show(t('pro.toasts.restored', {user: keyRefOf(key)}));
};

const saveName = async (text) => {
  if (dialogKey.value.partner) await proKeysStore.patchNetworkKeyMeta(dialogKey.value.goodId, {label: text});
  else await proKeysStore.patchKeyMeta(dialogKey.value.id, {name: text});
  showDialogName.value = false;
  toastStore.show(text ? t('pro.toasts.nameSaved') : t('pro.toasts.nameCleared'));
};

const saveNote = async (text) => {
  await proKeysStore.patchKeyMeta(dialogKey.value.id, {note: text});
  showDialogNote.value = false;
  toastStore.show(text ? t('pro.toasts.noteSaved') : t('pro.toasts.noteCleared'));
};

const saveSold = async (sum) => {
  if (dialogKey.value.partner) await proKeysStore.patchNetworkKeyMeta(dialogKey.value.goodId, {sold: sum});
  else await proKeysStore.patchKeyMeta(dialogKey.value.id, {sold: sum});
  showDialogSold.value = false;
  toastStore.show(sum ? t('pro.toasts.soldSaved') : t('pro.toasts.soldCleared'));
};

const confirmAction = async () => {
  if (confirmKind.value === 'del') {
    await proKeysStore.removeKey(dialogKey.value.id);
    toastStore.show(t('pro.toasts.deleted'));
  } else {
    await proKeysStore.setKeyOff(dialogKey.value.id, true);
    toastStore.show(t('pro.toasts.deactivated'));
  }
  showDialogConfirm.value = false;
};
</script>
