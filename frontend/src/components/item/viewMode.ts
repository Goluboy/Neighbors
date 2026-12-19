import type { ItemDetails, UUID } from '../../api/types'

export type ItemViewMode = 'owner' | 'renter'

/** Владелец видит панель управления, остальные — запрос в аренду. */
export function getItemViewMode(item: ItemDetails, currentUserId: UUID | null): ItemViewMode {
  return currentUserId !== null && item.owner.id === currentUserId ? 'owner' : 'renter'
}
