<template>
  <ProDialog
    :cancel-label="t('pro.dialogs.confirm.keep')"
    :max-width="520"
    :primary-label="kind === 'del' ? t('pro.dialogs.confirm.delete') : t('pro.dialogs.confirm.deactivate')"
    :title="kind === 'del' ? t('pro.dialogs.confirm.deleteTitle') : t('pro.dialogs.confirm.deactivateTitle')"
    primary-variant="red"
    @close="emit('close')"
    @primary="emit('confirm')"
  >
    <div class="pro-dialog__body">
      <!-- Сначала название, которое дал пользователь; ниже системный псевдоним и тариф. -->
      <div class="pro-dialog__headline">{{ displayName }}</div>
      <div class="pro-dialog__lead">{{ keyItem.name ? `${keyItem.user} · ${tierName}` : tierName }}</div>
      <div class="pro-dialog__question">{{ text }}</div>
      <div class="pro-dialog__confirm-note">{{ note }}</div>
    </div>
  </ProDialog>
</template>

<script setup>
import {computed} from 'vue';
import {useI18n} from 'vue-i18n';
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

const displayName = computed(() => props.keyItem.name || props.keyItem.user);

// Имя ключа уже в заголовке блока - в тексте его не повторяем.
const text = computed(() => (props.kind === 'del'
  ? t('pro.dialogs.confirm.deleteText')
  : t('pro.dialogs.confirm.deactivateText')));

const note = computed(() => (props.kind === 'del'
  ? t('pro.dialogs.confirm.deleteNote')
  : t('pro.dialogs.confirm.offNote')));
</script>
