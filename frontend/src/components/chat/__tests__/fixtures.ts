import type {
  BookingDetails,
  ItemDetails,
  Message,
  UserPublic,
} from '../../../api/types'

export function makeUserPublic(overrides: Partial<UserPublic> = {}): UserPublic {
  return {
    id: 'user-2',
    name: 'Пётр Петров',
    avatar_url: null,
    rating: 4.8,
    reviews_count: 12,
    distance_m: null,
    ...overrides,
  }
}

export function makeItemDetails(overrides: Partial<ItemDetails> = {}): ItemDetails {
  return {
    id: 'item-1',
    owner_id: 'owner-1',
    category_id: 'cat-1',
    title: 'Шуруповёрт',
    description: 'Аккумуляторный шуруповёрт',
    deposit_amount: 2000,
    deal_type: 'money',
    price_per_day: 150,
    status: 'available',
    main_photo_url: null,
    created_at: '2026-12-01T10:00:00Z',
    owner: makeUserPublic({ id: 'owner-1', name: 'Иван Иванов' }),
    category: {
      id: 'cat-1',
      name: 'Инструменты',
      slug: 'tools',
      description: null,
      icon_url: null,
      is_active: true,
      sort_order: 1,
    },
    photos: [],
    distance_m: null,
    ...overrides,
  }
}

interface BookingDetailsOverrides {
  id?: string
  status?: BookingDetails['status']
  renterId?: string
  ownerId?: string
  item?: ItemDetails
  renter?: UserPublic
  owner?: UserPublic
}

export function makeBookingDetails(overrides: BookingDetailsOverrides = {}): BookingDetails {
  const item = overrides.item ?? makeItemDetails()
  const renter = overrides.renter ?? makeUserPublic({ id: overrides.renterId ?? 'user-2' })
  const owner = overrides.owner ?? makeUserPublic({ id: overrides.ownerId ?? 'owner-1', name: 'Иван Иванов' })
  return {
    id: overrides.id ?? 'booking-1',
    item_id: item.id,
    renter_id: renter.id,
    owner_id: owner.id,
    status: overrides.status ?? 'pending',
    deposit_held_amount: item.deposit_amount,
    start_date: '2026-12-04T00:00:00Z',
    end_date: '2026-12-06T23:59:59Z',
    created_at: '2026-12-01T10:00:00Z',
    item: { ...item, owner_id: owner.id },
    renter,
    owner,
    reviews: [],
  }
}

export function makeMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'msg-1',
    sender_id: 'owner-1',
    content: 'Привет! Шуруповёрт готов. Забирайте в пятницу после 18.',
    is_read: false,
    created_at: '2026-12-04T17:42:00Z',
    ...overrides,
  }
}
