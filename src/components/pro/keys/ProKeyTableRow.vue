<template>
  <div
    :class="{'pro-key-table__row--muted': isDead}"
    :data-key-id="keyItem.id"
    :title="t('pro.table.expandHint')"
    class="pro-key-table__row"
    @click="emit('toggle-expand', keyItem.id)"
  >
    <!-- Колонка «ключ» - только номер; полное системное имя идёт второй
         строкой под названием, иначе оно налезало на соседнюю ячейку. -->
    <div class="pro-key-table__cell pro-key-table__cell--user">
      <span class="pro-key-table__expand-icon">{{ expanded ? '▾' : '▸' }}</span>
      <span :title="keyItem.user" class="pro-key-table__user-num">{{ partner ? 'PRO' : userNum }}</span>
    </div>
    <div class="pro-key-table__cell pro-key-table__cell--name">
      <div class="pro-key-table__name-block">
        <!-- VIP-ключ партнёра: имя не правится, второй строкой - срок оплаты у партнёра. -->
        <div v-if="partner && keyItem.vip" class="pro-key-table__name">{{ keyItem.defaultName }}</div>
        <button
          v-else-if="partner"
          :title="hasName ? t('pro.menu.rename') : t('pro.menu.addName')"
          class="pro-key-table__name pro-key-table__name--button"
          type="button"
          @click.stop="emit('open-name', keyItem)"
        >
          {{ hasName ? keyItem.name : keyItem.defaultName }}
        </button>
        <div v-else :class="{'pro-key-table__name--unnamed': !hasName, 'pro-key-table__name--dead': isDead}" :title="displayName" class="pro-key-table__name">
          {{ displayName }}
        </div>
        <div v-if="partner && keyItem.vip" class="pro-key-table__user">{{ t('pro.network.fields.until') }} {{ untilText }}</div>
        <div v-else-if="partner && hasName" class="pro-key-table__user">{{ keyItem.defaultName }}</div>
        <div v-else-if="keyItem.user" :title="keyItem.user" class="pro-key-table__user">{{ keyItem.user }}</div>
      </div>
      <button v-if="hasNote && !partner" :aria-label="t('pro.menu.comment')" :title="t('pro.card.hasNote')" class="pro-key-table__note-icon" type="button" @click.stop="emit('open-note', keyItem)">
        <SvgIcon name="pro-note"/>
      </button>
    </div>
    <div class="pro-key-table__cell">
      <span v-if="partner" class="pro-key-table__tariff">{{ t(`pro.network.kind.${keyItem.kind}`) }}</span>
      <span v-else :class="{'pro-key-table__tariff--free': isFree, 'pro-key-table__tariff--muted': isDead}" class="pro-key-table__tariff">
        {{ kindLabel }}
      </span>
    </div>
    <div v-if="partner" :class="keyItem.revoking ? 'pro-key-table__cell--status-off' : 'pro-key-table__cell--status-ok'" class="pro-key-table__cell pro-key-table__cell--status">
      <span class="pro-key-table__status-dot"></span>{{ keyItem.revoking ? t('pro.network.revoke.status') : t('pro.status.ok') }}
    </div>
    <div v-else :class="`pro-key-table__cell--status-${status}`" class="pro-key-table__cell pro-key-table__cell--status">
      <span class="pro-key-table__status-dot"></span>{{ statusWord }}
    </div>
    <!-- PRO-ключ сети: дат, визитов и трафика узел не видит, срок живёт в счетах. -->
    <div v-if="partner" class="pro-key-table__cell pro-key-table__cell--mono pro-key-table__cell--faded">—</div>
    <div v-else :class="{'pro-key-table__cell--dead': isDead}" class="pro-key-table__cell pro-key-table__cell--mono">
      {{ issuedText }}
    </div>
    <div class="pro-key-table__cell pro-key-table__cell--mono pro-key-table__cell--faded">{{ partner ? '—' : lastLabel }}</div>
    <div class="pro-key-table__cell pro-key-table__cell--mono pro-key-table__cell--right">{{ partner ? '—' : gbText }}</div>
    <div class="pro-key-table__cell pro-key-table__cell--right">
      <!-- VIP-ключ партнёра: цены продажи у нас нет, за него платят партнёру. -->
      <span v-if="partner && keyItem.vip" class="pro-key-table__sold pro-key-table__sold--muted">—</span>
      <button
        v-else
        :class="{'pro-key-table__sold--muted': !keyItem.sold}"
        class="pro-key-table__sold"
        type="button"
        @click.stop="emit('open-sold', keyItem)"
      >
        {{ soldText }}
      </button>
    </div>
    <div class="pro-key-table__cell pro-key-table__cell--actions">
      <button
        :aria-label="copyLabel"
        :title="copyLabel"
        class="pro-key-table__copy"
        type="button"
        @click.stop="emit('copy', keyItem)"
      >
        ⧉
      </button>
      <button
        v-if="!(partner && (keyItem.revoking || keyItem.vip))"
        ref="gearRef"
        :aria-label="t('pro.card.actions')"
        :title="t('pro.card.actions')"
        class="pro-key-table__gear"
        type="button"
        @click.stop="emit('toggle-menu', keyItem.id)"
      >
        ⚙
      </button>

      <!-- Меню позиционируется от шестерёнки (телепорт в #app): его не режет
           прокрутка таблицы, при нехватке места снизу раскрывается вверх. -->
      <ProKeyMenu
        v-if="menuOpen && !(partner && (keyItem.revoking || keyItem.vip))"
        :anchor="gearRef"
        :has-name="hasName"
        :has-note="hasNote"
        :has-sold="Boolean(keyItem.sold)"
        :partner="partner"
        variant="table"
        @close="onMenuClose"
        @deactivate="emit('open-confirm', keyItem, partner ? 'partner_off' : 'off')"
        @delete="emit('open-confirm', keyItem, 'del')"
        @note="emit('open-note', keyItem)"
        @rename="emit('open-name', keyItem)"
        @sold="emit('open-sold', keyItem)"
      />
    </div>

    <div v-if="expanded" class="pro-key-table__expanded" @click.stop>
      <ProKeyProtoSwitcher :key-item="keyItem" class="pro-key-table__proto" @copy="emit('copy', keyItem)">
        <button v-if="!isDead" class="pro-key-table__proto-copy" type="button" @click="emit('copy', keyItem)">
          {{ copyLabel }}
        </button>
      </ProKeyProtoSwitcher>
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
  expanded: {type: Boolean},
  // PRO-ключ партнёрской сети (utils/proNetworkKeys): без меню, цены и визитов;
  // keyItem.vip - VIP-ключ самого партнёра, только чтение.
  partner: {type: Boolean, default: false},
});

const emit = defineEmits([
  'copy', 'toggle-menu', 'close-menu', 'toggle-expand',
  'open-sold', 'open-name', 'open-note', 'open-confirm',
]);

const {t} = useI18n();
const {
  status, isFree, isDead,
  hasName, hasNote, displayName, statusWord, kindLabel,
  issuedText, lastLabel, gbText, soldText,
} = useProKeyView(toRef(props, 'keyItem'));

const gearRef = ref(null);

// VIP-ключ партнёра: срок, до которого он оплачен у партнёра.
const untilText = computed(() => (props.keyItem.expiresAt ? formatDate(new Date(props.keyItem.expiresAt)) : '—'));

// Подпись копирования - по выбранным протоколу и формату (PRO 09).
const {label: copyLabel} = useProCopyLabel(toRef(props, 'keyItem'));

// Esc закрывает меню и возвращает фокус на кнопку; клик мимо - просто закрывает.
const onMenuClose = (reason) => {
  emit('close-menu', props.keyItem);
  if (reason === 'escape') nextTick(() => gearRef.value?.focus());
};

// Системные имена keydesk - «095 Беспробудный Маршалл»: в узкой колонке
// показываем только номер (или всё имя, если номера нет).
const userNum = computed(() => (props.keyItem.user || '').match(/^\d+/)?.[0] || props.keyItem.user);


</script>
