<template>
  <ProDialog
    :primary-disabled="!picked"
    :primary-label="t('pro.network.choose.primary')"
    :title="t('pro.dialogs.create.title')"
    @close="emit('close')"
    @primary="onPrimary"
  >
    <ProTierOptions v-model="picked" :question="t('pro.network.choose.question')" :tiers="tiers" scope="pro.network.tiers"/>
  </ProDialog>
</template>

<script setup>
import {ref} from 'vue';
import {useI18n} from 'vue-i18n';
import ProDialog from '@/components/pro/dialogs/ProDialog.vue';
import ProTierOptions from '@/components/pro/dialogs/ProTierOptions.vue';

// «Какой ключ выдаём?»: Free создаёт ключ узла (мастер как раньше), PRO Basic /
// PRO Unlim выпускает ministry через бота, вид ключа уходит в deep link, бот
// ничего не спрашивает. Ключ появляется в разделе PRO-ключей сам (опрос узла).
const props = defineProps({
  tiers: {
    type: Array,
    default: () => ['free', 'basic', 'unlim'],
  },
});

const emit = defineEmits(['close', 'free', 'pro']);

const {t} = useI18n();

const picked = ref(props.tiers.length === 1 ? props.tiers[0] : null);

const onPrimary = () => {
  if (!picked.value) return;
  if (picked.value === 'free') emit('free');
  else emit('pro', picked.value);
};
</script>
