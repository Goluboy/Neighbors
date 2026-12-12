/**
 * Маппинг табов «Моих вещей» на статусы контракта (docs/openapi.yaml).
 *
 * Ruling: в ItemStatus контракта только available | booked | rented | hidden —
 * статусов Drafts/Archive из макета нет (черновики созданием объявления не
 * предусмотрены). Поэтому таба два: «Активные» (все не скрытые: available,
 * booked, rented) и «Скрытые» (status=hidden — результат itemsApi.hide).
 * «Активные» запрашивает весь список без status и фильтрует hidden на клиенте:
 * параметр status в GET /items/me одиночный, multiselect'а нет.
 */
import type { Item, ItemStatus } from '../../api/types'

export interface MyItemsTab {
  readonly id: 'active' | 'hidden'
  readonly label: string
  /** undefined — запрос без status (все статусы), иначе — одиночный фильтр контракта. */
  readonly status?: ItemStatus
}

export const ACTIVE_TAB: MyItemsTab = { id: 'active', label: 'Активные' }
export const HIDDEN_TAB: MyItemsTab = { id: 'hidden', label: 'Скрытые', status: 'hidden' }

export const MY_ITEMS_TABS: readonly MyItemsTab[] = [ACTIVE_TAB, HIDDEN_TAB]

/** Параметры GET /items/me для таба (itemsApi.mine). */
export function mineQueryFor(tab: MyItemsTab): { status?: ItemStatus } {
  return tab.status === undefined ? {} : { status: tab.status }
}

/** Активная вещь — любая не скрытая (booked/rented тоже видны соседям в каталоге). */
export function isActiveItem(item: Item): boolean {
  return item.status !== 'hidden'
}
