<template>
  <div class="pro-page">
    <RouterLink :to="{path: '/', query: route.query}" class="pro-page__back">
      ← {{ t('pro.nav.backToKeys') }}
    </RouterLink>

    <div class="pro-page__header">
      <div class="pro-page__header-main">
        <div class="pro-page__eyebrow">
          <template v-if="brigadeName">{{ t('pro.invoices.subtitleNamed', {name: brigadeName}) }}</template>
          <template v-else>{{ t('pro.invoices.subtitle') }}</template>
        </div>
        <h1 class="pro-page__title">{{ t('pro.invoices.title') }}</h1>
      </div>
    </div>

    <div v-if="error" class="pro-analytics__note pro-analytics__note--boxed">
      <span class="pro-analytics__note-icon">!</span>
      <span>{{ t('pro.invoices.failed') }}</span>
      <button class="pro-invoices__retry" type="button" @click="load">{{ t('pro.retry') }}</button>
    </div>
    <div v-else-if="!data" class="pro-analytics__loading">{{ t('pro.invoices.loading') }}</div>

    <template v-else>
      <div v-if="!next" class="pro-analytics__note pro-analytics__note--boxed">
        <span class="pro-analytics__note-icon">i</span>
        <span>{{ t('pro.invoices.inactive') }}</span>
      </div>

      <!-- Предварительный расчёт: узел знает период подписки, список ключей и
           цены; сам инвойс и ссылку на оплату присылает бот. -->
      <div v-else class="pro-invoices__state" data-testid="pro-invoice-estimate">
        <div class="pro-invoices__state-head">
          <div class="pro-invoices__state-title">{{ t('pro.invoices.estimate.title') }}</div>
          <div class="pro-invoices__state-stamp">{{ t('pro.invoices.estimate.stamp') }}</div>
          <div class="pro-invoices__state-sum">≈ {{ sum(next.totalCents) }}</div>
        </div>
        <div class="pro-invoices__state-next">
          {{ t('pro.invoices.estimate.next', {date: formatDate(new Date(next.date))}) }}
          · {{ t('pro.invoices.estimate.period', {from: formatShort(new Date(next.periodFrom)), to: formatShort(new Date(next.periodTo))}) }}
        </div>
        <div class="pro-invoices__state-lines">
          <div v-for="(line, i) in lines" :key="i" class="pro-invoices__state-line">
            <span class="pro-invoices__state-line-name">{{ line.title }}</span>
            <span v-if="line.detail" class="pro-invoices__state-line-detail">{{ line.detail }}</span>
            <span class="pro-invoices__state-line-sum">{{ line.free ? t('pro.invoices.estimate.freeInTrial') : sum(line.amountCents) }}</span>
          </div>
          <div class="pro-invoices__state-line pro-invoices__state-line--total">
            <span class="pro-invoices__state-line-name">{{ t('pro.invoices.estimate.total') }}</span>
            <span class="pro-invoices__state-line-sum">{{ sum(next.totalCents) }}</span>
          </div>
          <!-- Сколько уже набежало за ключи сверх подписки: дни с выдачи по сегодня
               по той же дневной цене. Подписка начисляется в день инвойса целиком. -->
          <div v-if="next.extraKeys" class="pro-invoices__state-line pro-invoices__state-line--accrued" data-testid="pro-invoice-accrued">
            <span class="pro-invoices__state-line-name">{{ t('pro.invoices.estimate.accrued') }}</span>
            <span class="pro-invoices__state-line-detail">{{ formatShort(accruedAt) }}</span>
            <span class="pro-invoices__state-line-sum">≈ {{ sum(next.accruedCents) }}</span>
          </div>
        </div>
        <div class="pro-invoices__state-included">{{ includedText }}</div>
        <div v-if="!keysKnown" class="pro-invoices__state-warn">{{ t('pro.invoices.estimate.keysUnknown') }}</div>
        <div class="pro-invoices__state-note">{{ t('pro.invoices.estimate.note') }}</div>
      </div>

      <div v-if="prices" class="pro-invoices__totals">
        <div class="pro-invoices__total">
          <div class="pro-invoices__total-label">{{ t('pro.invoices.prices.subscription') }}</div>
          <div class="pro-invoices__total-value">{{ t('pro.invoices.prices.perMonth', {sum: sum(prices.subscriptionCents)}) }}</div>
        </div>
        <div class="pro-invoices__total">
          <div class="pro-invoices__total-label">{{ t('pro.invoices.prices.firstMonth') }}</div>
          <div class="pro-invoices__total-value">{{ sum(prices.firstMonthCents) }}</div>
        </div>
        <div class="pro-invoices__total">
          <div class="pro-invoices__total-label">{{ t('pro.invoices.prices.extraBasic') }}</div>
          <div class="pro-invoices__total-value">{{ t('pro.invoices.prices.perMonth', {sum: sum(prices.extraBasicCents)}) }}</div>
        </div>
        <div class="pro-invoices__total">
          <div class="pro-invoices__total-label">{{ t('pro.invoices.prices.extraUnlim') }}</div>
          <div class="pro-invoices__total-value">{{ t('pro.invoices.prices.perMonth', {sum: sum(prices.extraUnlimCents)}) }}</div>
        </div>
        <div class="pro-invoices__total">
          <div class="pro-invoices__total-label">{{ t('pro.invoices.prices.included') }}</div>
          <div class="pro-invoices__total-value">{{ t('pro.plurals.keys', prices.includedKeys) }}</div>
        </div>
      </div>

      <div class="pro-invoices__history">
        <div class="pro-invoices__history-title">{{ t('pro.invoices.history.title') }}</div>
        <div class="pro-invoices__history-empty">
          <template v-if="next">{{ t('pro.invoices.history.empty', {date: formatDate(new Date(next.date))}) }}</template>
          <template v-else>{{ t('pro.invoices.history.emptyInactive') }}</template>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {computed, onMounted} from 'vue';
import {RouterLink, useRoute} from 'vue-router';
import {storeToRefs} from 'pinia';
import {useI18n} from 'vue-i18n';
import {useProInvoicesStore} from '@/store/proInvoices';
import {useProKeysStore} from '@/store/proKeys';
import {networkKeyCard} from '@/utils/proNetworkKeys';
import {formatDate, formatShort, money} from '@/utils/proFormat';

const {t} = useI18n();
const route = useRoute();
const invoicesStore = useProInvoicesStore();
const proKeysStore = useProKeysStore();
const {data, error, next, prices, keysKnown} = storeToRefs(invoicesStore);
const {brigadeName, isLoaded, networkKeys} = storeToRefs(proKeysStore);

const load = async () => {
  await invoicesStore.fetch();
};

onMounted(() => {
  load();
  // Имена PRO-ключей в строках - из общего списка («PRO Unlim 4» или метка
  // бригадира); при прямом заходе на страницу список ещё не загружен.
  if (!networkKeys.value.length) proKeysStore.fetchNetworkKeys();
  if (!isLoaded.value) proKeysStore.fetchKeys().catch(() => {});
});

// Сумма в валюте ответа; money() знает только евро.
const sum = (cents) => {
  const currency = prices.value?.currency || 'EUR';
  if (currency === 'EUR') return money(cents / 100);
  return `${(cents / 100).toFixed(2)} ${currency}`;
};

// Момент, на который узел посчитал «на сегодня»; у мока и демо - сейчас.
const accruedAt = computed(() => {
  const d = new Date(next.value?.accruedAt || Date.now());
  return Number.isNaN(d.getTime()) ? new Date() : d;
});

const cardsByGoodId = computed(() => {
  const map = {};
  networkKeys.value.forEach((key, i) => {
    const card = networkKeyCard(key, i, t);
    map[card.goodId] = card;
  });
  return map;
});

const lines = computed(() => (next.value?.lines || []).map((line) => {
  if (line.kind === 'subscription') {
    return {
      title: t(line.variant === 'first_month' ? 'pro.invoices.estimate.subscriptionFirst' : 'pro.invoices.estimate.subscriptionMonth'),
      detail: '',
      amountCents: line.amountCents,
    };
  }
  const card = cardsByGoodId.value[line.keyId];
  const title = card ? (card.name || card.defaultName) : (line.label || t(`pro.network.kind.${line.variant || 'basic'}`));
  const period = line.days >= line.periodDays
    ? t('pro.invoices.estimate.fullMonth')
    : t('pro.invoices.estimate.days', {days: line.days, total: line.periodDays});
  const soFar = t('pro.invoices.estimate.daysSoFar', {days: line.accruedDays});
  // Выключенный бригадиром ключ: считается до дня выключения, прожитые дни остаются (решение 39).
  if (line.endedAt) {
    const ended = t('pro.invoices.estimate.endedOn', {date: formatShort(new Date(line.endedAt))});
    return {title, detail: line.free ? ended : `${ended} · ${period}`, amountCents: line.amountCents, free: line.free};
  }
  return {title, detail: line.free ? period : `${soFar} · ${period}`, amountCents: line.amountCents, free: line.free};
}));

const includedText = computed(() => t('pro.invoices.estimate.included', {
  included: t('pro.plurals.keys', next.value?.includedKeys || 0),
  extra: t('pro.plurals.keys', next.value?.extraKeys || 0),
}));
</script>
