<template>
  <ProDialog
    :cancel-label="t('pro.dialogs.confirm.keep')"
    :max-width="520"
    :primary-label="primaryLabel"
    :title="title"
    primary-variant="red"
    @close="emit('close')"
    @primary="emit('confirm')"
  >
    <div class="pro-dialog__body">
      <!-- Сначала название, которое дал пользователь; ниже системный псевдоним и тариф. -->
      <div class="pro-dialog__headline">{{ displayName }}</div>
      <div class="pro-dialog__lead">{{ lead }}</div>
      <div class="pro-dialog__question">{{ text }}</div>
      <div class="pro-dialog__confirm-note">{{ note }}</div>
    </div>
  </ProDialog>
</template>

<script setup>
import {computed, toRef} from 'vue';
import {useI18n} from 'vue-i18n';
import {useProKeyView} from '@/composables/useProKeyView';
import ProDialog from '@/components/pro/dialogs/ProDialog.vue';

const props = defineProps({
  keyItem: {
    type: Object,
    required: true,
  },
  kind: {
    type: String,
    required: true,
  },
});

const emit = defineEmits(['close', 'confirm']);

const {t} = useI18n();

// partner_off - выключение PRO-ключа сети у партнёра (решение 39): ключ
// перестаёт работать у покупателя навсегда, прожитые дни остаются в счёте.
const isPartnerOff = computed(() => props.kind === 'partner_off');

const displayName = computed(() => (isPartnerOff.value
  ? (props.keyItem.name || props.keyItem.defaultName)
  : (props.keyItem.name || props.keyItem.user)));

// The kind label (Free / paid) comes from the same view model as the card. The old tier name
// went away with the tiers (8b77398) but stayed referenced here, so every delete / deactivate
// confirmation of a node key threw «tierName is not defined» and never opened (12-29, two brigadiers).
const {kindLabel} = useProKeyView(toRef(props, 'keyItem'));

const lead = computed(() => {
  if (isPartnerOff.value) return props.keyItem.name ? props.keyItem.defaultName : t(`pro.network.kind.${props.keyItem.kind}`);
  return props.keyItem.name ? `${props.keyItem.user} · ${kindLabel.value}` : kindLabel.value;
});

const title = computed(() => {
  if (isPartnerOff.value) return t('pro.network.revoke.title');
  return props.kind === 'del' ? t('pro.dialogs.confirm.deleteTitle') : t('pro.dialogs.confirm.deactivateTitle');
});

const primaryLabel = computed(() => {
  if (isPartnerOff.value) return t('pro.network.revoke.confirm');
  return props.kind === 'del' ? t('pro.dialogs.confirm.delete') : t('pro.dialogs.confirm.deactivate');
});

// Имя ключа уже в заголовке блока - в тексте его не повторяем.
const text = computed(() => {
  if (isPartnerOff.value) return t('pro.network.revoke.text');
  return props.kind === 'del' ? t('pro.dialogs.confirm.deleteText') : t('pro.dialogs.confirm.deactivateText');
});

const note = computed(() => {
  if (isPartnerOff.value) return t('pro.network.revoke.note');
  return props.kind === 'del' ? t('pro.dialogs.confirm.deleteNote') : t('pro.dialogs.confirm.offNote');
});
</script>
