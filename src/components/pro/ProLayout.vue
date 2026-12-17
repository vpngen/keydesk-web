<template>
  <div class="pro-layout">
    <div class="pro-layout__sheet">
      <ProHeader @open-tour="openTour"/>
      <slot/>
    </div>
  </div>
  <teleport to="#app">
    <ProTour v-if="isTourOpen" @close="closeTour"/>
    <ProGrowthNotice v-if="achievement === GROWTH_NOTICE_ID && !isTourOpen" @close="dismissAchievement"/>
    <ProAchievementCard v-else-if="achievement && !isTourOpen" :id="achievement" @close="dismissAchievement"/>
  </teleport>
</template>

<script setup>
import {onMounted, ref} from 'vue';
import {useRoute} from 'vue-router';
import {storeToRefs} from 'pinia';
import ProHeader from '@/components/pro/ProHeader.vue';
import ProTour from '@/components/pro/ProTour.vue';
import ProAchievementCard from '@/components/pro/ProAchievementCard.vue';
import ProGrowthNotice from '@/components/pro/ProGrowthNotice.vue';
import {useProAchievements} from '@/composables/useProAchievements';
import {GROWTH_NOTICE_ID} from '@/utils/proAchievements';
import {useProKeysStore} from '@/store/proKeys';
import {safeGetItem, safeSetItem} from '@/utils/safeStorage';

const TOUR_SEEN_KEY = 'isProTourSeen';

const route = useRoute();
const proKeysStore = useProKeysStore();
const {isLoaded: keysLoaded} = storeToRefs(proKeysStore);

const isTourOpen = ref(false);

// Ачивки встают в очередь после тура: карточка показывается, когда тур закрыт.
const {current: achievement, dismiss: dismissAchievement} = useProAchievements();

const openTour = () => {
  isTourOpen.value = true;
};

const closeTour = () => {
  isTourOpen.value = false;
  safeSetItem(TOUR_SEEN_KEY, '1');
};

// Ключи грузим один раз на вход; ошибку показывает ProKeys (store.loadError),
// тур не открываем, пока ключницы нет на экране.
onMounted(async () => {
  if (!keysLoaded.value) {
    try {
      await proKeysStore.fetchKeys();
    } catch {
      return;
    }
  }
  if (route.name === 'Home' && !safeGetItem(TOUR_SEEN_KEY)) {
    isTourOpen.value = true;
  }
});
</script>
