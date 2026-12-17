import {defineStore} from 'pinia';
import {ref} from 'vue';
import axios from 'axios';
import {jwtDecode} from 'jwt-decode';
import {apiLink} from '@/const/api';
import {useProfileStore} from '@/store/profile';

export const useAuthStore = defineStore('auth', () => {
  const token = ref(null);
  let tokenPromise = null;

  const fetchToken = ({force = false} = {}) => {
    if (tokenPromise && !force) {
      return tokenPromise;
    }

    const profileStore = useProfileStore();

    tokenPromise = axios.post(`${apiLink}/token`)
      .then((r) => {
        token.value = r.data.Token;
        axios.defaults.headers.common['Authorization'] = `Bearer ${token.value}`;

        const decoded = jwtDecode(token.value);
        profileStore.isVIP = decoded.vip;
        profileStore.urlVIP = decoded.vip_url;
        // PRO claims of the keydesk (PRO_STATE_TRIAL.md 6.1): `pro` boolean,
        // `pro_state` and `pro_until` strings. Only boolean true switches the
        // real PRO paths on; older nodes send no `pro_state` at all.
        profileStore.isPRO = decoded.pro === true;
        profileStore.proState = typeof decoded.pro_state === 'string' ? decoded.pro_state : '';
        profileStore.proUntil = typeof decoded.pro_until === 'string' ? decoded.pro_until : '';
        profileStore.urlPRO = decoded.pro_url;
        profileStore.uuid = decoded.sub;
        profileStore.country = typeof decoded.country === 'string' ? decoded.country.toLowerCase() : '';

        return token.value;
      })
      .catch((error) => {
        tokenPromise = null;
        throw error;
      });

    return tokenPromise;
  };

  return {
    token,
    fetchToken,
  };
});
