import {computed} from 'vue';
import {storeToRefs} from 'pinia';
import {useProfileStore} from '@/store/profile';
import {isDevOrStageHost} from '@/const/api';
import {devKnob} from '@/utils/devKnob';
import {today} from '@/utils/proFormat';

const ACTIVE = ['trial', 'paid'];
const KNOWN = ['trial', 'paid', 'expired', 'cancelled'];

/**
 * Состояние подписки PRO из токена keydesk (`pro`, `pro_state`, `pro_until`,
 * PRO_STATE_TRIAL.md 6.1). Узел с `pro` = true без `pro_state` (старый флаг) -
 * оплаченная подписка без срока. Мок-стенд без claim: ?proState=... или
 * пробный период на 14 дней.
 */
export function useProSubscription() {
  const {isPRO, proState, proUntil} = storeToRefs(useProfileStore());

  const isReal = computed(() => isPRO.value === true || KNOWN.includes(proState.value));

  const state = computed(() => {
    if (isPRO.value === true) return KNOWN.includes(proState.value) ? proState.value : 'paid';
    if (KNOWN.includes(proState.value)) return proState.value;
    if (!isDevOrStageHost) return '';
    const knob = devKnob('proState');
    return KNOWN.includes(knob) ? knob : 'trial';
  });

  const until = computed(() => {
    if (isReal.value) {
      if (!proUntil.value) return null;
      const d = new Date(proUntil.value);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (state.value === 'trial') {
      const d = today();
      d.setDate(d.getDate() + 14);
      return d;
    }
    if (state.value === 'paid') {
      const d = today();
      d.setDate(d.getDate() + 30);
      return d;
    }
    return null;
  });

  const daysLeft = computed(() => {
    if (!until.value) return null;
    return Math.max(0, Math.ceil((until.value - new Date()) / 86400000));
  });

  const isActive = computed(() => ACTIVE.includes(state.value));

  return {state, until, daysLeft, isActive, isReal};
}
