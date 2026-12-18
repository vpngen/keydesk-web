<template>
  <div class="popup">
    <div class="popup__overlay error"/>
    <div class="popup__alert error">
      <div class="popup__icon-sad-error"/>
      <div class="popup__title error">
        {{ t('cabinet.popupError.title') }}
      </div>
      <div class="popup__text error">
        {{ t('cabinet.popupError.retry') }}
      </div>
      <div class="popup__text error">
	      <span>
	        {{ t('cabinet.popupError.contactBefore') }}
	      </span>
        <span>
	        <a class="popup__error-link" href="https://t.me/vgsup_bot" target="_blank">
	           {{ t('cabinet.popupError.contactLink') }}
	        </a>
	      </span>
        <span>
	         {{ t('cabinet.popupError.contactAfter') }}
	      </span>
      </div>
    </div>
  </div>
</template>
<script setup>
import {useI18n} from 'vue-i18n';

const {t} = useI18n();
</script>
