/**
 * Тонкие функции API по доменам — обёртки над request.
 * Пути соответствуют контракту (docs/API.md); base /api/v1 задаётся клиентом через VITE_API_BASE_URL.
 */
import { request } from './client'
import type {
  BookingAction,
  BookingCreate,
  BookingDetails,
  BookingIssueCreate,
  BookingListQuery,
  BookingListResponse,
  Booking,
  CatalogQuery,
  CatalogResponse,
  Category,
  Item,
  ItemCreate,
  ItemDetails,
  ItemListResponse,
  ItemUpdate,
  Location,
  LocationUpdate,
  Message,
  MessageListResponse,
  MyItemsQuery,
  NotificationListResponse,
  TokenResponse,
  TransactionListResponse,
  UnreadCountResponse,
  Wallet,
  UserProfile,
  UserPublic,
  UserUpdate,
} from './types'

const API_V1 = '/api/v1'

export const authApi = {
  /** POST /auth/phone/send-code — отправить SMS-код (202, тело нас не интересует). */
  async sendCode(phone: string): Promise<void> {
    await request(`${API_V1}/auth/phone/send-code`, {
      method: 'POST',
      body: { phone },
    })
  },
  /** POST /auth/phone/verify — проверить код, получить токены. */
  verify(phone: string, code: string): Promise<TokenResponse> {
    return request(`${API_V1}/auth/phone/verify`, {
      method: 'POST',
      body: { phone, code },
    })
  },
}

export const usersApi = {
  me(): Promise<UserProfile> {
    return request(`${API_V1}/users/me`)
  },
  updateMe(patch: UserUpdate): Promise<UserProfile> {
    return request(`${API_V1}/users/me`, { method: 'PATCH', body: patch })
  },
  /** PUT /users/me/location — по контракту возвращает Location. */
  updateLocation(location: LocationUpdate): Promise<Location> {
    return request(`${API_V1}/users/me/location`, {
      method: 'PUT',
      body: location,
    })
  },
  getPublic(id: string): Promise<UserPublic> {
    return request(`${API_V1}/users/${id}/public`)
  },
}

export const categoriesApi = {
  list(): Promise<Category[]> {
    return request(`${API_V1}/categories`)
  },
  get(slug: string): Promise<Category> {
    return request(`${API_V1}/categories/${slug}`)
  },
}

export const itemsApi = {
  create(data: ItemCreate): Promise<Item> {
    return request(`${API_V1}/items`, { method: 'POST', body: data })
  },
  get(id: string): Promise<ItemDetails> {
    return request(`${API_V1}/items/${id}`)
  },
  mine(query: MyItemsQuery = {}): Promise<ItemListResponse> {
    return request(`${API_V1}/items/me`, { params: { ...query } })
  },
  update(id: string, patch: ItemUpdate): Promise<Item> {
    return request(`${API_V1}/items/${id}`, { method: 'PATCH', body: patch })
  },
  hide(id: string): Promise<void> {
    return request(`${API_V1}/items/${id}/hide`, { method: 'POST' })
  },
  show(id: string): Promise<void> {
    return request(`${API_V1}/items/${id}/show`, { method: 'POST' })
  },
  remove(id: string): Promise<void> {
    return request(`${API_V1}/items/${id}`, { method: 'DELETE' })
  },
}

export const catalogApi = {
  list(query: CatalogQuery = {}): Promise<CatalogResponse> {
    return request(`${API_V1}/catalog`, { params: { ...query } })
  },
}

export const bookingsApi = {
  create(data: BookingCreate): Promise<Booking> {
    return request(`${API_V1}/bookings`, { method: 'POST', body: data })
  },
  mine(query: BookingListQuery = {}): Promise<BookingListResponse> {
    return request(`${API_V1}/bookings/me`, { params: { ...query } })
  },
  get(id: string): Promise<BookingDetails> {
    return request(`${API_V1}/bookings/${id}`)
  },
  action(id: string, action: BookingAction): Promise<Booking> {
    return request(`${API_V1}/bookings/${id}/${action}`, { method: 'POST' })
  },
  reportIssue(id: string, issue: BookingIssueCreate): Promise<Booking> {
    return request(`${API_V1}/bookings/${id}/report-issue`, {
      method: 'POST',
      body: issue,
    })
  },
}

export const chatApi = {
  /** GET /bookings/{id}/messages — история по возрастанию id, постранично (cursor/limit по контракту). */
  listMessages(
    bookingId: string,
    params: { cursor?: string; limit?: number } = {},
  ): Promise<MessageListResponse> {
    return request(`${API_V1}/bookings/${bookingId}/messages`, { params })
  },
  sendMessage(bookingId: string, content: string): Promise<Message> {
    return request(`${API_V1}/bookings/${bookingId}/messages`, {
      method: 'POST',
      body: { content },
    })
  },
  markRead(bookingId: string, untilMessageId: string): Promise<void> {
    return request(`${API_V1}/bookings/${bookingId}/messages/read`, {
      method: 'POST',
      params: { until_message_id: untilMessageId },
    })
  },
  unreadCount(): Promise<UnreadCountResponse> {
    return request(`${API_V1}/chats/unread-count`)
  },
}

export const walletApi = {
  get(): Promise<Wallet> {
    return request(`${API_V1}/wallet`)
  },
  transactions(): Promise<TransactionListResponse> {
    return request(`${API_V1}/wallet/transactions`)
  },
}

export const notificationsApi = {
  list(): Promise<NotificationListResponse> {
    return request(`${API_V1}/notifications`)
  },
}
