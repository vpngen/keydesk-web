<template>
  <div class="pro-dialog__body">
    <div v-if="keyLine" class="pro-dialog__key-row">
      <div class="pro-dialog__key-row-label">{{ t('pro.dialogs.upgrade.key') }}</div>
      <div class="pro-dialog__key-row-value">{{ keyLine }}</div>
    </div>
    <div class="pro-dialog__question">{{ question }}</div>
    <div
      v-for="tier in tiers"
      :key="tier"
      :class="{'pro-option--active': modelValue === tier}"
      class="pro-option"
      @click="emit('update:modelValue', tier)"
    >
      <div class="pro-option__dot"></div>
      <div class="pro-option__main">
        <div class="pro-option__head">
          <div class="pro-option__name">{{ t(`${scope}.${tier}.name`) }}</div>
          <div v-if="t(`${scope}.${tier}.price`)" class="pro-option__price">{{ t(`${scope}.${tier}.price`) }}</div>
        </div>
        <div class="pro-option__desc">{{ t(`${scope}.${tier}.desc`) }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import {useI18n} from 'vue-i18n';

defineProps({
  modelValue: {
    type: [String, null],
    default: null,
  },
  tiers: {
    type: Array,
    default: () => ['free', 'basic', 'unlim'],
  },
  question: {
    type: String,
    required: true,
  },
  // Строка «название · псевдоним · тариф» над вопросом (апгрейд).
  keyLine: {
    type: String,
    default: '',
  },
  // Раздел локали с name / price / desc для каждого пункта.
  scope: {
    type: String,
    default: 'pro.tiers',
  },
});

const emit = defineEmits(['update:modelValue']);

const {t} = useI18n();
</script>
