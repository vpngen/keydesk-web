// PRO-ключи партнёрской сети (store/proKeys networkKeys) в виде элемента
// общей сетки ключей: та же карточка и строка таблицы, что у ключей узла, в
// режиме partner (без переименования, заметки, цены и меню). Ссылка на
// страницу ключа лежит в configs.link, так что блок доступа и копирование
// работают как у обычного ключа. В списке они всегда первые, как VIP-ключи в
// обычной раскладке.
export function networkKeyCard(key, index, t) {
  return {
    id: `partner-${key.id}`,
    goodId: key.id,
    num: index + 1,
    user: '',
    // name - метка бригадира (переименование хранит узел), без неё карточка
    // показывает порядковое имя defaultName («PRO Unlim 1»).
    name: key.label || '',
    defaultName: t('pro.network.card', {kind: t(`pro.network.kind.${key.kind}`), n: index + 1}),
    note: '',
    configs: {link: key.content},
    proto: 'vless',
    sold: key.sold || 0,
    off: false,
    lastVisit: null,
    gb: 100000,
    usedGb: null,
    createdAt: null,
    kind: key.kind,
    expiresAt: key.expiresAt,
    partner: true,
    // vip - ключ самого партнёра (из VIP-подписки или купленный VIP-ключ):
    // бригадир платит за него партнёру, в наш счёт и лимиты он не входит,
    // поэтому только чтение: без имени, цены, меню и выключения.
    vip: key.kind === 'vip',
    // revoking - бригадир выключил ключ из ключницы, министерство отзывает
    // его у партнёра; через несколько секунд ключ уйдёт из списка.
    revoking: Boolean(key.revokeRequestedAt),
    revokeRequestedAt: key.revokeRequestedAt || '',
  };
}
