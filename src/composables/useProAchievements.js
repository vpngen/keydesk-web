import {watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {storeToRefs} from 'pinia';
import {useProKeysStore} from '@/store/proKeys';
import {demoAchievementKeys} from '@/demo';
import {useProAchievementsStore} from '@/store/proAchievements';
import * as proApi from '@/api/pro';
import {ACHIEVEMENT_IDS, GROWTH_NOTICE_ID, devKnob, economicsOf, growthNotice, keyAchievements, moneyAchievements} from '@/utils/proAchievements';

/**
 * Триггеры ачивок PRO. Смотрит на стор ключей (он меняет список только после
 * ответа API, так что «после успешного выпуска» выполняется само) и на
 * экономику цикла из /pro/analytics. При первом входе уже выполненные условия
 * отмечаются молча: ачивка - про момент события, а не про прошлое. Единственное
 * исключение - «Начало PRO», она показывается на первом входе.
 */
export function useProAchievements() {
  const route = useRoute();
  const router = useRouter();
  const keysStore = useProKeysStore();
  const store = useProAchievementsStore();
  const {keysList, isLoaded} = storeToRefs(keysStore);
  const {current} = storeToRefs(store);

  let baselined = false;
  let economicsTimer = null;

  // Какие ключи видят ачивки. В продукте - все; в демо-файле только выпущенные там.
  const scoped = () => demoAchievementKeys(keysList.value);

  const apply = (ids, silent) => {
    ids.forEach((id) => (silent ? store.grant(id) : store.unlock(id)));
  };

  const evaluateEconomics = async (silent) => {
    try {
      const analytics = await proApi.fetchProAnalytics(scoped());
      const ids = moneyAchievements(economicsOf(analytics));
      // «Половина» - веха по пути к «окупился»: если доход перешагнул обе сразу
      // (или «окупился» уже был), половину отмечаем без карточки.
      if (ids.includes('paid_off')) store.grant('half_paid_off');
      apply(ids, silent);
    } catch {
      /* аналитика недоступна - денежные ачивки подождут следующего изменения */
    }
  };

  const scheduleEconomics = () => {
    clearTimeout(economicsTimer);
    economicsTimer = setTimeout(() => evaluateEconomics(false), 400);
  };

  const start = async () => {
    store.load();
    const knobs = (devKnob('proAch') || '').split(',').filter(Boolean);
    if (knobs.includes('reset')) store.reset();

    apply(keyAchievements(scoped()), true);
    await evaluateEconomics(true);
    baselined = true;
    store.unlock('pro_start');
    // Уведомление о росте - не про момент: показываем и тому, кто перерос порог раньше.
    apply(growthNotice(scoped()), false);

    const previewable = [...ACHIEVEMENT_IDS, GROWTH_NOTICE_ID];
    const previews = knobs.includes('all') ? ACHIEVEMENT_IDS : knobs.filter((id) => previewable.includes(id));
    previews.forEach((id) => store.preview(id));

    // Ручка одноразовая: убираем её из адреса, иначе каждая перезагрузка
    // снова сбрасывает флаги и показывает «Начало PRO».
    if (knobs.length) router.replace({query: {...route.query, proAch: undefined}});
  };

  watch(isLoaded, (loaded) => {
    if (loaded && !baselined) start();
  }, {immediate: true});

  watch(keysList, () => {
    if (!baselined) return;
    apply(keyAchievements(scoped()), false);
    apply(growthNotice(scoped()), false);
    scheduleEconomics();
  }, {deep: true});

  return {current, dismiss: store.dismiss};
}
