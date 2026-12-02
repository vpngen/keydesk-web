<template>
  <div class="popup">
    <div class="popup__overlay"/>
    <div class="popup__alert">
      <div class="popup__emoji">
        <SvgIcon name="icon-construction"/>
      </div>
      <div class="popup__title qr-title">
        {{ t('cabinet.dialogConstruction.title') }}
      </div>
      <div class="popup__subtitle popup__subtitle--minimize-margin">
        {{ t('cabinet.dialogConstruction.expected') }}
      </div>
      <div class="popup__title popup__title--time-exp qr-title title-regular ">
        {{ till }}
      </div>
      <div class="popup__subtitle popup__subtitle--minimize-margin">
        {{ t('cabinet.dialogConstruction.calm') }}
      </div>
      <div class="popup__title qr-title">
        {{ message }}
      </div>
    </div>
  </div>
</template>

<script setup>
import SvgIcon from '@/components/SvgIcon.vue';
import {useI18n} from 'vue-i18n';

const {t} = useI18n();

defineProps({
  till: {
    type: String
  },
  message: {
    type: String
  },
});

</script>
