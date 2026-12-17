import {defineStore} from "pinia";
import {computed, ref} from "vue";

export const useProfileStore = defineStore('profile', () => {
  const isVIP = ref(undefined);
  const urlVIP = ref('');
  // PRO: `isPRO` is the node's "features on" claim (boolean true only), `proState`
  // is the subscription state (trial | paid | expired | cancelled, '' when the
  // brigade was never PRO) and `proUntil` the end of the current period (RFC 3339,
  // '' when open-ended or unknown). Set from the keydesk token in store/auth.
  const isPRO = ref(undefined);
  const proState = ref('');
  const proUntil = ref('');
  const urlPRO = ref('');
  const uuid = ref('');
  const country = ref('');

  // Strict: anything but boolean true (an old token, a string state, a mock
  // value) is "not PRO", so the real PRO paths never run on a mock shape.
  const isProActive = computed(() => isPRO.value === true);

  return {
    isVIP,
    urlVIP,
    isPRO,
    proState,
    proUntil,
    isProActive,
    urlPRO,
    uuid,
    country,
  };
});
