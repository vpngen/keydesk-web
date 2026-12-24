<template>
  <div :class="{'pro-key-card--dead': isDead}" :data-key-id="keyItem.id" class="pro-key-card">
    <div class="pro-key-card__head">
      <div class="pro-key-card__head-main">
        <div class="pro-key-card__name-row">
          <!-- VIP-ключ партнёра: имя не правится, только чтение. -->
          <span v-if="partner && keyItem.vip" class="pro-key-card__name">{{ keyItem.defaultName }}</span>
          <button
            v-else-if="partner"
            :title="hasName ? t('pro.menu.rename') : t('pro.menu.addName')"
            class="pro-key-card__name"
            type="button"
            @click.stop="emit('open-name', keyItem)"
          >
            {{ hasName ? keyItem.name : keyItem.defaultName }}
          </button>
          <button
            v-else
            :class="{'pro-key-card__name--unnamed': !hasName, 'pro-key-card__name--dead': isDead}"
            :title="hasName ? t('pro.menu.rename') : t('pro.menu.addName')"
            class="pro-key-card__name"
            type="button"
            @click.stop="emit('open-name', keyItem)"
          >
            {{ displayName }}
          </button>
          <button v-if="hasNote && !partner" :aria-label="t('pro.menu.comment')" :title="t('pro.card.hasNote')" class="pro-key-card__note-icon" type="button" @click.stop="emit('open-note', keyItem)">
            <SvgIcon name="pro-note"/>
          </button>
        </div>
        <div v-if="partner" :class="keyItem.revoking ? 'pro-key-card__status--off' : 'pro-key-card__status--ok'" class="pro-key-card__status">
          <span class="pro-key-card__status-dot"></span>
          <span>{{ keyItem.revoking ? t('pro.network.revoke.status') : t('pro.status.ok') }}</span><template v-if="hasName"><span class="pro-key-card__status-sep">·</span><span>{{ keyItem.defaultName }}</span></template>
        </div>
        <div v-else :class="`pro-key-card__status--${status}`" class="pro-key-card__status">
          <span class="pro-key-card__status-dot"></span>
          <span>{{ statusWord }}</span><span class="pro-key-card__status-sep">·</span><span>{{ keyItem.user }}</span>
        </div>
      </div>
      <div v-if="partner" class="pro-key-card__tariff">
        {{ t(`pro.network.kind.${keyItem.kind}`) }}
      </div>
      <div v-else :class="{'pro-key-card__tariff--free': isFree, 'pro-key-card__tariff--muted': isDead}" class="pro-key-card__tariff">
        {{ kindLabel }}
      </div>
    </div>

    <!-- PRO-ключ сети: срок живёт в счетах подписки, на карточке его нет.
         VIP-ключ партнёра: вместо цены - срок, за него платят партнёру. -->
    <div v-if="partner" class="pro-key-card__fields">
      <div class="pro-key-card__field">
        <div class="pro-key-card__field-label">{{ t('pro.network.fields.plan') }}</div>
        <div class="pro-key-card__field-value">{{ t(`pro.network.plan.${keyItem.kind}`) }}</div>
      </div>
      <div v-if="keyItem.vip" class="pro-key-card__field">
        <div class="pro-key-card__field-label">{{ t('pro.network.fields.until') }}</div>
        <div class="pro-key-card__field-value">{{ untilText }}</div>
      </div>
      <div v-else class="pro-key-card__field">
        <div class="pro-key-card__field-label">{{ t('pro.card.soldFor') }}</div>
        <button
          :class="{'pro-key-card__field-value--muted': !keyItem.sold}"
          class="pro-key-card__field-value pro-key-card__field-value--clickable"
          type="button"
          @click="emit('open-sold', keyItem)"
        >
          {{ soldText }}
        </button>
      </div>
    </div>

    <div v-else class="pro-key-card__fields">
      <div class="pro-key-card__field">
        <div class="pro-key-card__field-label">{{ isDead ? t('pro.card.disabled') : t('pro.card.issued') }}</div>
        <div :class="{'pro-key-card__field-value--dead': isDead}" class="pro-key-card__field-value">
          {{ issuedText }}
        </div>
      </div>
      <div class="pro-key-card__field">
        <div class="pro-key-card__field-label">{{ t('pro.card.lastVisit') }}</div>
        <div class="pro-key-card__field-value">{{ lastLabel }}</div>
      </div>
      <div class="pro-key-card__field">
        <div class="pro-key-card__field-label">{{ t('pro.card.traffic') }}</div>
        <div class="pro-key-card__field-value">{{ gbText }}</div>
      </div>
      <div class="pro-key-card__field">
        <div class="pro-key-card__field-label">{{ t('pro.card.soldFor') }}</div>
        <button
          :class="{'pro-key-card__field-value--muted': !keyItem.sold}"
          class="pro-key-card__field-value pro-key-card__field-value--clickable"
          type="button"
          @click="emit('open-sold', keyItem)"
        >
          {{ soldText }}
        </button>
      </div>
    </div>

    <ProKeyProtoSwitcher :key-item="keyItem" class="pro-key-card__proto" @copy="emit('copy', keyItem)"/>

    <div class="pro-key-card__footer">
      <button v-if="canCopy" class="pro-key-card__copy" type="button" @click="emit('copy', keyItem)">
        {{ partner ? t('pro.network.copy') : copyLabel }}
      </button>
      <div v-if="isDead" class="pro-key-card__dead-actions">
        <button class="pro-key-card__dead-restore" type="button" @click="emit('restore', keyItem)">{{ t('pro.card.restore') }}</button>
        <button class="pro-key-card__dead-delete" type="button" @click="emit('open-confirm', keyItem, 'del')">{{ t('pro.card.delete') }}</button>
      </div>
      <div class="pro-key-card__footer-spacer"></div>
      <button
        v-if="!isDead && !(partner && (keyItem.revoking || keyItem.vip))"
        ref="gearRef"
        :aria-label="t('pro.card.actions')"
        :title="t('pro.card.actions')"
        class="pro-key-card__gear"
        type="button"
        @click.stop="emit('toggle-menu', keyItem.id)"
      >
        ⚙
      </button>
      <ProKeyMenu
        v-if="menuOpen && !(partner && (keyItem.revoking || keyItem.vip))"
        :copy-label="partner ? t('pro.network.copy') : copyLabel"
        :has-name="hasName"
        :has-note="hasNote"
        :has-sold="Boolean(keyItem.sold)"
        :partner="partner"
        variant="card"
        @close="onMenuClose"
        @copy="emit('copy', keyItem)"
        @deactivate="emit('open-confirm', keyItem, partner ? 'partner_off' : 'off')"
        @delete="emit('open-confirm', keyItem, 'del')"
        @note="emit('open-note', keyItem)"
        @rename="emit('open-name', keyItem)"
        @sold="emit('open-sold', keyItem)"
      />
    </div>
  </div>
</template>

<script setup>
import {computed, nextTick, ref, toRef} from 'vue';
import {useI18n} from 'vue-i18n';
import SvgIcon from '@/components/SvgIcon.vue';
import ProKeyProtoSwitcher from '@/components/pro/keys/ProKeyProtoSwitcher.vue';
import ProKeyMenu from '@/components/pro/keys/ProKeyMenu.vue';
import {useProKeyView} from '@/composables/useProKeyView';
import {useProCopyLabel} from '@/composables/useProCopyLabel';
import {formatDate} from '@/utils/proFormat';

const props = defineProps({
  keyItem: {
    type: Object,
    required: true,
  },
  menuOpen: {type: Boolean},
  // PRO-ключ партнёрской сети (store/proKeys networkKeys): та же карточка, но
  // без переименования, заметки, цены и меню - этих данных у узла нет; вместо
  // трафика и визитов - срок и тариф, в блоке доступа только ссылка.
  // keyItem.vip - VIP-ключ самого партнёра: ещё и без имени, цены и меню.
  partner: {type: Boolean, default: false},
});

const emit = defineEmits([
  'copy', 'restore', 'toggle-menu', 'close-menu',
  'open-sold', 'open-name', 'open-note', 'open-confirm',
]);

const {t} = useI18n();
const {
  status, isFree, isDead,
  hasName, hasNote, displayName, statusWord, kindLabel,
  issuedText, lastLabel, gbText, soldText,
} = useProKeyView(toRef(props, 'keyItem'));

const canCopy = computed(() => !isDead.value);

// VIP-ключ партнёра: срок, до которого он оплачен у партнёра.
const untilText = computed(() => (props.keyItem.expiresAt ? formatDate(new Date(props.keyItem.expiresAt)) : '—'));



// Подпись копирования - по выбранным протоколу и формату (PRO 09).
const {label: copyLabel} = useProCopyLabel(toRef(props, 'keyItem'));

const gearRef = ref(null);

// Esc закрывает меню и возвращает фокус на шестерёнку; клик мимо - просто закрывает.
const onMenuClose = (reason) => {
  emit('close-menu', props.keyItem);
  if (reason === 'escape') nextTick(() => gearRef.value?.focus());
};
</script>
