import type { ItemDetails, RentalFormat } from '../../../api/types'

/** Фабрика ItemDetails для тестов карточки товара. */
export function makeItemDetails(overrides: {
  ownerId?: string
  currentCategoryId?: string
  format?: RentalFormat
  status?: ItemDetails['status']
  photos?: number
} = {}): ItemDetails {
  const {
    ownerId = 'owner-1',
    currentCategoryId = 'cat-1',
    format = 'free',
    status = 'available',
    photos = 3,
  } = overrides
  return {
    id: 'item-1',
    title: 'Шуруповёрт',
    description: 'Подходит для мелкого ремонта. В комплекте две батареи.',
    deposit_amount: 2000,
    format,
    status,
    main_photo_url: null,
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
