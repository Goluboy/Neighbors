import type { ItemDetails, RentalFormat } from '../../../api/types'

/** Фабрика ItemDetails для тестов карточки товара. */
export function makeItemDetails(overrides: {
  ownerId?: string
  currentCategoryId?: string
  dealType?: RentalFormat
  pricePerDay?: number | null
  status?: ItemDetails['status']
  photos?: number
} = {}): ItemDetails {
  const {
    ownerId = 'owner-1',
    currentCategoryId = 'cat-1',
    dealType = 'free',
    pricePerDay = null,
    status = 'available',
    photos = 3,
  } = overrides
  return {
    id: 'item-1',
    owner_id: ownerId,
    category_id: currentCategoryId,
    title: 'Шуруповёрт',
    description: 'Подходит для мелкого ремонта. В комплекте две батареи.',
    deposit_amount: 2000,
    deal_type: dealType,
    price_per_day: pricePerDay,
    status,
    main_photo_url: null,
    created_at: '2026-01-01T00:00:00Z',
    owner: {
      id: ownerId,
      name: 'Иван Иванов',
      avatar_url: null,
      rating: 4.8,
      reviews_count: 12,
      distance_m: null,
    },
    category: {
      id: currentCategoryId,
      name: 'Ремонт',
      slug: 'repair',
      description: null,
      icon_url: null,
      is_active: true,
      sort_order: 1,
    },
    photos: Array.from({ length: photos }, (_, index) => ({
      id: `photo-${index + 1}`,
      url: `https://example.com/photo-${index + 1}.jpg`,
      is_main: index === 0,
      sort_order: index,
    })),
    distance_m: 250,
  }
}
