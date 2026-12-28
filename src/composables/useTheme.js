import {computed, ref, watch} from 'vue';
import {storeToRefs} from 'pinia';
import {useI18n} from 'vue-i18n';
import {useProfileStore} from '@/store/profile';
import {hasSavedLocale, LOCALES, themeLocaleJsonUrl} from '@/i18n';
import {COUNTRY_THEMES, THEME_LOCALES, themeForCountry} from '@/const/themes';

// Оверлеи переводов грузятся один раз на тему, сколько бы компонентов ни
// вызвали useTheme(); флаг готовности общий для всех.
const themeMessagesLoading = new Map(); // name -> Promise
const themeMessagesReady = ref('');
const themeLocaleApplied = new Set();

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Objects merge key by key, arrays and scalars replace. vue-i18n's own
// mergeLocaleMessage merges arrays index by index, so an overlay could never
// shorten a list such as the FAQ or the data table.
function mergeOverlay(base, overlay) {
  const out = {...base};
  for (const [key, value] of Object.entries(overlay)) {
    out[key] = isPlainObject(value) && isPlainObject(out[key]) ? mergeOverlay(out[key], value) : value;
  }
  return out;
}

async function loadThemeMessages(name, i18n) {
  if (!themeMessagesLoading.has(name)) {
    themeMessagesLoading.set(name, (async () => {
      for (const locale of THEME_LOCALES) {
        try {
          const res = await fetch(themeLocaleJsonUrl(name, locale), {cache: 'no-cache'});
          if (res.ok) {
            i18n.setLocaleMessage(locale, mergeOverlay(i18n.getLocaleMessage(locale), await res.json()));
          }
        } catch (error) {
          console.error('[theme] locale overlay', name, locale, error);
        }
      }
    })());
  }

  await themeMessagesLoading.get(name);
  themeMessagesReady.value = name;
}

// The skin opens in its own language unless the brigadier already picked one
// with the header switch (that choice is persisted and wins).
function applyThemeLocale(name, i18n) {
  if (themeLocaleApplied.has(name)) {
    return;
  }
  themeLocaleApplied.add(name);
  const code = COUNTRY_THEMES[name]?.defaultLocale;
  if (code && LOCALES.includes(code) && !hasSavedLocale()) {
    i18n.locale.value = code;
  }
}

/**
 * Страновое оформление кейдеска.
 *
 * Источник - claim `country` в токене кейдеска (поле `country` в brigade.json).
 * "ru" или отсутствие claim'а - обычный вид; известная страна (сейчас "kg")
 * включает свою тему и имеет приоритет над VIP- и PRO-оформлением, остальные
 * бригады не меняются никак.
 *
 * Страновая тема - это VIP-ключница в другом оформлении (Юсуп, 28.12.2026):
 * бесплатная бригада с country=kg выглядит как обычная бесплатная, тема
 * включается только вместе с VIP. Поэтому country можно выставлять бригаде
 * при создании, а вид переключится в момент vipon.
 */
export function useTheme() {
  const profileStore = useProfileStore();
  const {country, isVIP} = storeToRefs(profileStore);
  const i18n = useI18n({useScope: 'global'});

  const themeName = computed(() => (isVIP.value === true ? themeForCountry(country.value) : ''));
  const themeConfig = computed(() => (themeName.value ? COUNTRY_THEMES[themeName.value] : null));
  const isThemed = computed(() => Boolean(themeName.value));
  const isThemeTextReady = computed(() => isThemed.value && themeMessagesReady.value === themeName.value);

  watch(themeName, (name) => {
    if (name) {
      loadThemeMessages(name, i18n).then(() => applyThemeLocale(name, i18n));
    }
  }, {immediate: true});

  return {themeName, themeConfig, isThemed, isThemeTextReady};
}
