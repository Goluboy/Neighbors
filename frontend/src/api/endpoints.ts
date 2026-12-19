/**
 * Тонкие функции API по доменам — обёртки над request.
 * Пути соответствуют контракту (docs/API.md); base /api/v1 задаётся клиентом через VITE_API_BASE_URL.
 */
import { request } from './client'
import type {
  BookingAction,
  BookingCreate,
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
  LocationUpdate,
  Message,
  MessageListResponse,
  MyItemsQuery,
  NotificationListResponse,
  TokenResponse,
  TransactionListResponse,
  UnreadCountResponse,
  UUID,
  Wallet,
  UserProfile,
  UserPublic,
  UserUpdate,
} from './types'

const API_V1 = '/api/v1'

export const authApi = {
  /** POST /auth/email/send-code — отправить код подтверждения на email. */
  async sendCode(email: string): Promise<void> {
    await request(`${API_V1}/auth/email/send-code`, {
      method: 'POST',
      body: { email, purpose: 'registration' },
    })
  },
  /** POST /auth/register — проверить код, создать аккаунт и получить токены. */
  register(email: string, code: string, password: string, name?: string): Promise<TokenResponse> {
    return request(`${API_V1}/auth/register`, {
      method: 'POST',
      body: { email, code, password, name: name || null },
    })
  },
  /** POST /auth/login — вход по email и паролю. */
  login(email: string, password: string): Promise<TokenResponse> {
    return request(`${API_V1}/auth/login`, {
      method: 'POST',
      body: { email, password },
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
  /** PUT /users/me/location — бэкенд возвращает обновлённый профиль целиком. */
  updateLocation(location: LocationUpdate): Promise<UserProfile> {
    return request(`${API_V1}/users/me/location`, {
      method: 'PUT',
      body: location,
    })
  },
  getPublic(id: UUID): Promise<UserPublic> {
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
  get(id: UUID): Promise<ItemDetails> {
    return request(`${API_V1}/items/${id}`)
  },
  mine(query: MyItemsQuery = {}): Promise<ItemListResponse> {
    return request(`${API_V1}/items/me`, { params: { ...query } })
  },
  update(id: UUID, patch: ItemUpdate): Promise<Item> {
    return request(`${API_V1}/items/${id}`, { method: 'PATCH', body: patch })
  },
  hide(id: UUID): Promise<void> {
    return request(`${API_V1}/items/${id}/hide`, { method: 'POST' })
  },
  show(id: UUID): Promise<void> {
    return request(`${API_V1}/items/${id}/show`, { method: 'POST' })
  },
  remove(id: UUID): Promise<void> {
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
  get(id: UUID): Promise<Booking> {
    return request(`${API_V1}/bookings/${id}`)
  },
  action(id: UUID, action: BookingAction): Promise<Booking> {
    return request(`${API_V1}/bookings/${id}/${action}`, { method: 'POST' })
  },
  reportIssue(id: UUID, issue: BookingIssueCreate): Promise<Booking> {
    return request(`${API_V1}/bookings/${id}/report-issue`, {
      method: 'POST',
      params: { reason: issue.reason },
    })
  },
}

export const chatApi = {
  /** GET /bookings/{id}/messages — бэкенд возвращает массив сообщений (контракт допускает и { items }). */
  listMessages(
    bookingId: UUID,
    params: { cursor?: string; limit?: number } = {},
  ): Promise<Message[] | MessageListResponse> {
    return request(`${API_V1}/bookings/${bookingId}/messages`, { params })
  },
  sendMessage(bookingId: UUID, content: string): Promise<Message> {
    return request(`${API_V1}/bookings/${bookingId}/messages`, {
      method: 'POST',
      body: { content },
    })
  },
  markRead(bookingId: UUID, untilMessageId: UUID): Promise<void> {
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
