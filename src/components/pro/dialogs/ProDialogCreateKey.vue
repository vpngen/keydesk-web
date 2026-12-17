<template>
  <ProDialog
    :has-cancel="false"
    :primary-disabled="primaryDisabled"
    :primary-label="primaryLabel"
    :title="t('pro.dialogs.create.title')"
    @close="emit('close')"
    @primary="onPrimary"
  >
    <!-- 1 · создаём ключ -->
    <div v-if="phase === 'start'" class="pro-dialog__body">
      <div class="pro-dialog__lead">{{ t('pro.dialogs.create.startLead') }}</div>
      <div class="pro-dialog__question">{{ t('pro.dialogs.create.startQuestion') }}</div>
      <div v-if="busy" class="pro-dialog__foot-note">{{ t('pro.dialogs.create.creatingFree') }}</div>
    </div>

    <!-- 2 · ключ готов: название и комментарий -->
    <div v-else-if="phase === 'name'" class="pro-dialog__body">
      <div class="pro-dialog__headline">{{ t('pro.dialogs.create.readyTitle') }}</div>
      <div class="pro-dialog__lead">{{ t('pro.dialogs.create.readyLeadFree') }}</div>

      <div class="pro-dialog__field-label">{{ t('pro.dialogs.create.nameLabel') }}</div>
      <div class="pro-dialog__input-box">
        <input
          v-model="name"
          :maxlength="PRO_LIMITS.name"
          :placeholder="t('pro.dialogs.create.namePlaceholder')"
          class="pro-dialog__input"
          type="text"
        >
        <div class="pro-dialog__counter">{{ name.length }} / {{ PRO_LIMITS.name }}</div>
      </div>

      <div class="pro-dialog__field-label">{{ t('pro.dialogs.create.noteLabelOpt') }}</div>
      <div class="pro-dialog__input-box pro-dialog__input-box--soft">
        <textarea
          v-model="note"
          :maxlength="PRO_LIMITS.note"
          :placeholder="t('pro.dialogs.create.notePlaceholder')"
          class="pro-dialog__textarea"
          rows="3"
        ></textarea>
        <div class="pro-dialog__counter">{{ note.length }} / {{ PRO_LIMITS.note }}</div>
      </div>
      <div class="pro-dialog__warning">{{ t('pro.dialogs.create.piiJoke') }}</div>
    </div>

    <!-- 3 · готово: передать или подключить самому, продал - укажи сумму -->
    <div v-else class="pro-dialog__body">
      <div class="pro-dialog__headline">{{ t('pro.dialogs.create.freeReadyTitle', {name: savedName}) }}</div>
      <div class="pro-dialog__lead">{{ t('pro.dialogs.create.freeReadyLead') }}</div>
      <div class="pro-dialog__info">{{ t('pro.dialogs.create.soldHintReady') }}</div>
    </div>
  </ProDialog>
</template>

<script setup>
import {computed, ref} from 'vue';
import {useI18n} from 'vue-i18n';
import ProDialog from '@/components/pro/dialogs/ProDialog.vue';
import {useProKeysStore} from '@/store/proKeys';
import {useProToastStore} from '@/store/proToast';
import {PRO_LIMITS} from '@/assets/constants/proConstants';

const emit = defineEmits(['close', 'goto']);

const {t} = useI18n();
const proKeysStore = useProKeysStore();
const toastStore = useProToastStore();

// start → name → ready. Оплаты на этом пути нет: подписка PRO постоплатная,
// а платным ключ делает сумма продажи в меню карточки.
const phase = ref('start');
const busy = ref(false);
const createdKey = ref(null);
const name = ref('');
const note = ref('');
const savedName = ref('');

const primaryLabel = computed(() => {
  if (phase.value === 'start') return t('pro.dialogs.create.submitFree');
  if (phase.value === 'name') return t('pro.dialogs.create.saveName');
  return t('pro.dialogs.create.gotoKey');
});

const primaryDisabled = computed(() => busy.value || (phase.value === 'name' && !name.value.trim()));

const create = async () => {
  busy.value = true;
  try {
    createdKey.value = await proKeysStore.createKey({proto: 'vless', name: '', note: '', sold: 0});
    toastStore.show(t('pro.toasts.created'));
    phase.value = 'name';
  } catch (error) {
    console.error(error);
    toastStore.show(t('pro.toasts.createFailed'));
  } finally {
    busy.value = false;
  }
};

const save = async () => {
  busy.value = true;
  try {
    await proKeysStore.patchKeyMeta(createdKey.value.id, {name: name.value.trim(), note: note.value.trim()});
    savedName.value = name.value.trim();
    phase.value = 'ready';
  } catch (error) {
    console.error(error);
    toastStore.show(t('pro.toasts.saveFailed'));
  } finally {
    busy.value = false;
  }
};

const onPrimary = () => {
  if (busy.value) return;
  if (phase.value === 'start') {
    create();
    return;
  }
  if (phase.value === 'name') {
    save();
    return;
  }
  emit('goto', createdKey.value);
};
</script>
