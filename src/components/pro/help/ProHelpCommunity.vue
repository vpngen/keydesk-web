<template>
  <section class="pro-community">
    <div class="pro-community__card">
      <div class="pro-community__head">{{ t('pro.help.community.eyebrow') }}</div>
      <div class="pro-community__body">
        <div class="pro-community__art">
          <img :alt="t('pro.help.community.alt')" :src="communityArt" class="pro-community__image">
        </div>
        <h2 class="pro-community__title">{{ t('pro.help.community.title') }}</h2>
        <div class="pro-community__lead">{{ t('pro.help.community.lead') }}</div>
        <div class="pro-community__steps">
          <div class="pro-community__step">
            <div class="pro-community__step-num">1</div>
            <I18nT class="pro-community__step-text" keypath="pro.help.community.s1" tag="div">
              <template #app>
                <a :href="SIMPLEX_APP_URL" class="pro-help__support-link" rel="noopener" target="_blank">SimpleX Chat</a>
              </template>
            </I18nT>
          </div>
          <div class="pro-community__step">
            <div class="pro-community__step-num">2</div>
            <div class="pro-community__step-text">{{ t('pro.help.community.s2') }}</div>
          </div>
          <div class="pro-community__step">
            <div class="pro-community__step-num">3</div>
            <I18nT class="pro-community__step-text" keypath="pro.help.community.s3" tag="div">
              <template #link>
                <a :href="COMMUNITY_CHAT_URL" class="pro-help__support-link" rel="noopener" target="_blank">{{ t('pro.help.community.s3link') }}</a>
              </template>
            </I18nT>
          </div>
        </div>
        <div class="pro-community__actions">
          <a :href="COMMUNITY_CHAT_URL" class="pro-community__cta" rel="noopener" target="_blank">
            {{ t('pro.help.community.cta') }}
          </a>
          <a :href="SIMPLEX_APP_URL" class="pro-community__secondary" rel="noopener" target="_blank">
            {{ t('pro.help.community.download') }}
          </a>
        </div>
        <div class="pro-community__private">{{ t('pro.help.community.private') }}</div>
      </div>
    </div>
  </section>
</template>

<script setup>
import {I18nT, useI18n} from 'vue-i18n';
import {COMMUNITY_CHAT_URL, SIMPLEX_APP_URL} from '@/assets/constants/proConstants';
import communityArt from '@/assets/images/pro/community.webp';

// «Чат кабанчиков» - сообщество PRO-бригадиров в SimpleX (текст Ивана Дроботова,
// 25.12.2026). Картинка без фона: белый матт переведён в прозрачность, чтобы она
// лежала на бумаге ключницы как рисунок, а не как вставленный скан.
const {t} = useI18n();
</script>
