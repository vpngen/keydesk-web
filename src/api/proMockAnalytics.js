/**
 * Аналитика для мок-стенда (dev/stage без PRO-claim): приближение той же
 * структуры, что отдаёт GET /pro/analytics (форма keydesk feature/pro-tier),
 * посчитанное по списку ключей. Реальная PRO-бригада эти цифры никогда не
 * видит - см. fetchProAnalytics.
 */

import {REVENUE_HISTORY} from '@/api/proMockData';
import {isPaid} from '@/utils/proKeys';
import {daysSinceVisit, monthShift, toIso} from '@/utils/proFormat';

const MOCK_THRESHOLDS = {inactiveDays: 14, goodRenewalPct: 75};

const sum = (list, pick) => list.reduce((acc, item) => acc + (pick(item) || 0), 0);

export function buildMockAnalytics(keys) {
  const paid = keys.filter(isPaid);
  const active = paid.filter((k) => !k.off);
  const expectedRevenue = sum(active, (k) => k.sold);
  const avgPrice = active.length ? Math.round(expectedRevenue / active.length * 100) / 100 : 0;

  const stoppedKeys = paid.filter((k) => k.off);
  const newKeys = active.filter((k) => k.createdAt && daysSinceVisit(k.createdAt) < 30);
  const inactive = active.filter((k) => k.lastVisit && daysSinceVisit(k.lastVisit) >= MOCK_THRESHOLDS.inactiveDays);

  const eligible = active.length + stoppedKeys.length;
  const rate = eligible ? Math.round(active.length / eligible * 100) : 0;

  const months = [...REVENUE_HISTORY, expectedRevenue].map((value, i) => ({
    month: toIso(monthShift(i - REVENUE_HISTORY.length)).slice(0, 7),
    available: true,
    reconstructed: false,
    expected: value,
  }));

  return {
    period: {start: monthShift(0).toISOString(), end: monthShift(1).toISOString(), index: 1},
    economics: {expectedRevenue},
    paidUsers: {
      active: active.length,
      newCount: newKeys.length,
      stopped: stoppedKeys.length,
      net: newKeys.length - stoppedKeys.length,
      avgPrice,
    },
    renewals: {
      status: eligible ? 'final' : 'no_data',
      eligible,
      renewed: active.length,
      rate,
      changePp: eligible ? 5 : null,
      good: eligible > 0 && rate >= MOCK_THRESHOLDS.goodRenewalPct,
    },
    recommendations: {
      notRenewed: {count: stoppedKeys.length, ids: stoppedKeys.map((k) => k.id)},
      inactivePaid: {count: inactive.length, ids: inactive.map((k) => k.id)},
    },
    thresholds: {...MOCK_THRESHOLDS},
    months,
  };
}
