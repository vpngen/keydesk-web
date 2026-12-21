import {defineStore} from 'pinia';
import {computed, ref} from 'vue';
import * as proApi from '@/api/pro';

// Инвойсы PRO: пока только предварительный расчёт следующего (узел GET
// /pro/invoices); история появится, когда министерство начнёт отдавать счета.
export const useProInvoicesStore = defineStore('proInvoices', () => {
  const data = ref(null);
  const error = ref(null);
  const isLoading = ref(false);

  const fetch = async () => {
    isLoading.value = true;
    try {
      data.value = await proApi.fetchProInvoices();
      error.value = null;
    } catch (e) {
      console.error(e);
      error.value = e;
    } finally {
      isLoading.value = false;
    }
  };

  const next = computed(() => data.value?.next || null);
  const prices = computed(() => data.value?.prices || null);
  const keysKnown = computed(() => data.value?.keysKnown === true);
  const history = computed(() => data.value?.history || []);

  return {data, error, isLoading, next, prices, keysKnown, history, fetch};
});
