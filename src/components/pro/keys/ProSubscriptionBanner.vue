<template>
  <div v-if="state" :class="`pro-banner--${tone}`" class="pro-banner" data-tour="banner">
    <div class="pro-banner__header" @click="isOpen = !isOpen">
      <div class="pro-banner__label">{{ t('pro.subscription.label') }}</div>
      <div class="pro-banner__title">PRO</div>
      <div class="pro-banner__stamp">{{ t(`pro.subscription.stamp.${state}`) }}</div>
      <div class="pro-banner__spacer"></div>
      <div class="pro-banner__chevron">{{ isOpen ? '▴' : '▾' }}</div>
    </div>
    <div v-if="isOpen" class="pro-banner__cells">
      <div v-for="(cell, i) in cells" :key="i" class="pro-banner__cell">
        <div class="pro-banner__cell-label">{{ cell.label }}</div>
        <div :class="[`pro-banner__cell-value--${cell.tone}`, {'pro-banner__cell-value--strong': i === 0}]" class="pro-banner__cell-value">
          {{ cell.value }}
        </div>
        <div class="pro-banner__cell-sub">{{ cell.sub }}</div>
      </div>
    </div>
    <div v-if="!isActive" class="pro-banner__note">{{ t('pro.subscription.endedNote') }}</div>
  </div>
</template>

<script setup>
import {computed, onMounted, ref} from 'vue';
import {storeToRefs} from 'pinia';
import {useI18n} from 'vue-i18n';
import {useProKeysStore} from '@/store/proKeys';
import {useProInvoicesStore} from '@/store/proInvoices';
import {useProSubscription} from '@/composables/useProSubscription';
import {formatDate, money} from '@/utils/proFormat';

// Баннер подписки: состояние и срок из токена (useProSubscription), сумма
// следующего инвойса - предварительный расчёт узла (store/proInvoices); сам
// счёт и оплата идут через бот - здесь только факты, без кнопок оплаты.
const {t} = useI18n();
const {keysList, paidCount} = storeToRefs(useProKeysStore());
const invoicesStore = useProInvoicesStore();
const {next: nextInvoice} = storeToRefs(invoicesStore);
const {state, until, daysLeft, isActive} = useProSubscription();

onMounted(() => {
  if (isActive.value && !invoicesStore.data && !invoicesStore.isLoading) invoicesStore.fetch();
});

const isOpen = ref(false);

// Оформление: активные состояния - базовое, закончившиеся - красная рамка (как
// просроченный инвойс в макете).
const tone = computed(() => (isActive.value ? state.value : 'overdue'));

const untilText = computed(() => (until.value ? formatDate(until.value) : t('pro.subscription.open')));
const daysText = computed(() => {
  if (daysLeft.value === null) return '';
  return daysLeft.value === 0 ? t('pro.subscription.lastDay') : t('pro.subscription.daysLeft', {days: daysLeft.value});
});

const paidCell = computed(() => ({
  label: t('pro.subscription.paidKeys'),
  value: t('pro.subscription.paidKeysValue', {paid: paidCount.value, total: keysList.value.length}),
  sub: t('pro.subscription.paidKeysSub'),
  tone: 'ink',
}));

// Третья ячейка: сумма из расчёта узла, пока он не пришёл - прежняя подпись.
const estimateCell = (label, fallback) => {
  if (!nextInvoice.value) return {label, ...fallback, tone: 'ink'};
  return {
    label,
    value: t('pro.subscription.nextEstimateValue', {sum: money(nextInvoice.value.totalCents / 100)}),
    sub: t('pro.subscription.nextEstimateSub'),
    tone: 'ink',
  };
};

const cells = computed(() => {
  if (state.value === 'trial') {
    return [
      {label: t('pro.subscription.trialUntil'), value: untilText.value, sub: daysText.value, tone: 'ink'},
      paidCell.value,
      estimateCell(t('pro.subscription.next'), {value: t('pro.subscription.nextTrialValue'), sub: t('pro.subscription.nextTrialSub')}),
    ];
  }
  if (state.value === 'paid') {
    return [
      {label: t('pro.subscription.paidUntil'), value: untilText.value, sub: daysText.value, tone: 'ink'},
      paidCell.value,
      estimateCell(t('pro.subscription.nextPaidLabel'), {value: t('pro.subscription.nextPaidValue'), sub: t('pro.subscription.nextPaidSub')}),
    ];
  }
  return [
    {label: t('pro.subscription.endedAt'), value: until.value ? formatDate(until.value) : '—', sub: '', tone: 'danger'},
    {label: t('pro.subscription.paidKeys'), value: t('pro.subscription.endedKeys'), sub: '', tone: 'danger'},
    {label: t('pro.subscription.renew'), value: t('pro.subscription.renewValue'), sub: '', tone: 'ink'},
  ];
});
</script>
