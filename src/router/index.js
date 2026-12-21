import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router';
import { storeToRefs } from 'pinia';
import { homePage, notificationsPage, proAnalyticsPage, proHelpPage, proInvoicesPage } from '@/pages';
import { useAuthStore } from '@/store/auth';
import { useProfileStore } from '@/store/profile';
import { isDevOrStageHost } from '@/const/api';
import { IS_DEMO, demoKnob } from '@/demo';

const router = createRouter({
  scrollBehavior: ()=> document.getElementById('app').scrollIntoView({ behavior: 'smooth' }),
  // Демо-файл живёт на file://, там работает только hash-история.
  history: IS_DEMO ? createWebHashHistory() : createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'Home',
      component: homePage,
    },
    {
      path: '/notifications',
      name: 'Notifications',
      component: notificationsPage,
    },
    {
      path: '/invoices',
      name: 'ProInvoices',
      component: proInvoicesPage,
      meta: { proOnly: true },
    },
    {
      path: '/analytics',
      name: 'ProAnalytics',
      component: proAnalyticsPage,
      meta: { proOnly: true },
    },
    {
      path: '/help',
      name: 'ProHelp',
      component: proHelpPage,
      meta: { proOnly: true },
    },
  ],
});

router.beforeEach(async (to) => {
  if (!to.meta.proOnly) return true;

  if (isDevOrStageHost && (to.query.pro === 'true' || demoKnob('pro') === 'true')) return true;

  const authStore = useAuthStore();
  const profileStore = useProfileStore();
  const { isPRO } = storeToRefs(profileStore);

  try {
    await authStore.fetchToken();
  } catch {
    return { path: '/', query: to.query };
  }

  if (isPRO.value === true) return true;

  return { path: '/', query: to.query };
});

export default router;
