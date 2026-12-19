import {computed} from 'vue';
import {useI18n} from 'vue-i18n';
import {statusOf, isPaid} from '@/utils/proKeys';
import {money, formatDate, lastVisitParts, formatGb} from '@/utils/proFormat';

/**
 * Вью-модель одного PRO-ключа (общая для карточки и строки таблицы):
 * статус, подписи, суммы. Цветовые ветки макета живут в SCSS-модификаторах.
 */
export function useProKeyView(keyRef) {
  const {t} = useI18n();

  const status = computed(() => statusOf(keyRef.value));
  const paid = computed(() => isPaid(keyRef.value));
  // Для модификаторов «free» в карточке и таблице.
  const isFree = computed(() => !paid.value);
  const isDead = computed(() => status.value === 'off');

  // Название ключа: метка бригадира (PRO), а без неё - имя ключа, которое у
  // него было до PRO (UserName узла, например «000 Напористый Санчес»), чтобы
  // при переходе на PRO ключи не теряли имён (Yusup, 2026-12-19). hasLabel -
  // есть именно метка; hasName - есть что показать.
  const hasLabel = computed(() => Boolean(keyRef.value.name && keyRef.value.name.trim()));
  const hasName = computed(() => hasLabel.value || Boolean(keyRef.value.user && keyRef.value.user.trim()));
  const hasNote = computed(() => Boolean(keyRef.value.note && keyRef.value.note.trim()));
  const displayName = computed(() => (hasLabel.value ? keyRef.value.name : (keyRef.value.user || t('pro.card.unnamed'))));

  const statusWord = computed(() => t(`pro.status.${status.value}`));
  // Метка ключа: Free или платный (указана сумма продажи).
  const kindLabel = computed(() => t(`pro.kinds.${paid.value ? 'paid' : 'free'}`));

  const issuedDate = computed(() => {
    const created = keyRef.value.createdAt ? new Date(keyRef.value.createdAt) : null;
    return created && !Number.isNaN(created.getTime()) ? created : null;
  });
  const issuedText = computed(() => (issuedDate.value ? formatDate(issuedDate.value) : '—'));

  const lastLabel = computed(() => {
    const parts = lastVisitParts(keyRef.value.lastVisit);
    // Ни разу не использованный ключ: вместо «—» показываем его возраст.
    if (!parts.key) {
      return issuedDate.value ? t('pro.card.createdOn', {date: formatDate(issuedDate.value)}) : '—';
    }
    if (parts.key === 'date') return parts.date;
    return `${t(`pro.card.${parts.key}`)}, ${parts.time}`;
  });

  const gbText = computed(() => {
    // Очень большая квота (безлимит) - показываем как ∞.
    if ((keyRef.value.gb || 0) >= 100000) return `∞ ${t('pro.card.gb')}`;
    return `${formatGb(keyRef.value.gb)} ${t('pro.card.gb')}`;
  });

  const soldText = computed(() => (keyRef.value.sold
    ? `${money(keyRef.value.sold)}${t('pro.card.perMonth')}`
    : t('pro.card.notSold')));

  return {
    status,
    isPaid: paid,
    isFree,
    isDead,
    hasName,
    hasNote,
    displayName,
    hasLabel,
    statusWord,
    kindLabel,
    issuedText,
    lastLabel,
    gbText,
    soldText,
  };
}
