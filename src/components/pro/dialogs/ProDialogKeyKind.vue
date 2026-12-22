<template>
  <ProDialog
    :has-cancel="!issue || issue.state === 'working'"
    :cancel-label="issue ? t('pro.network.progress.hide') : ''"
    :primary-disabled="issue ? issue.state === 'working' : !picked"
    :primary-label="primaryLabel"
    :title="t('pro.dialogs.create.title')"
    @close="emit('close')"
    @primary="onPrimary"
  >
    <ProTierOptions v-if="!issue" v-model="picked" :question="t('pro.network.choose.question')" :tiers="tiers" scope="pro.network.tiers"/>

    <!-- После «Далее» окно остаётся: ключ выпускается у нас на глазах, как ответ в чате -->
    <div v-else aria-live="polite" class="pro-dialog__body">
      <div class="pro-dialog__headline">
        {{ t(`pro.network.progress.${issue.state}.title`, {kind: kindName}) }}<span v-if="issue.state === 'working'" class="pro-dialog__dots"><i></i><i></i><i></i></span>
      </div>
      <div class="pro-dialog__lead">{{ issue.text || t(`pro.network.progress.${issue.state}.lead`, {kind: kindName}) }}</div>
    </div>
  </ProDialog>
</template>

<script setup>
import {computed, ref} from 'vue';
import {useI18n} from 'vue-i18n';
import ProDialog from '@/components/pro/dialogs/ProDialog.vue';
import ProTierOptions from '@/components/pro/dialogs/ProTierOptions.vue';

// «Какой ключ выдаём?»: Free создаёт ключ узла (мастер как раньше), PRO Basic /
// PRO Unlim выпускает ministry через узел. Окно не закрывается: issue (от
// ProKeys) ведёт его по состояниям working -> done / slow / error, пока ключ
// не появится в списке (опрос узла).
const props = defineProps({
  tiers: {
    type: Array,
    default: () => ['free', 'basic', 'unlim'],
  },
  // {kind, state: 'working' | 'done' | 'slow' | 'error' | 'limit', text?}; limit - лимит
  // ключей вида в триале, предупреждение с текстом узла, не ошибка
  issue: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(['close', 'free', 'pro', 'goto']);

const {t} = useI18n();

const picked = ref(props.tiers.length === 1 ? props.tiers[0] : null);

const kindName = computed(() => (props.issue ? t(`pro.network.kind.${props.issue.kind}`) : ''));

const primaryLabel = computed(() => {
  if (!props.issue) return t('pro.network.choose.primary');
  if (props.issue.state === 'working') return t('pro.network.progress.working.button');
  if (props.issue.state === 'done') return t('pro.network.progress.done.button');
  return t('pro.network.progress.close');
});

const onPrimary = () => {
  if (props.issue) {
    if (props.issue.state === 'done') emit('goto');
    else if (props.issue.state !== 'working') emit('close');
    return;
  }
  if (!picked.value) return;
  if (picked.value === 'free') emit('free');
  else emit('pro', picked.value);
};
</script>
