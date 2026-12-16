/**
 * TS-типы под фактические Pydantic-схемы бэкенда (backend/app/api/schemas.py).
 * Идентификаторы на бэкенде целочисленные; string допускается для параметров маршрута.
 */

export type UUID = number | string
/** Дата-время в формате RFC 3339. */
export type ISODateTime = string

// ---------- Пользователи ----------

/** Публичные данные пользователя (GET /users/{id}/public, владелец в ItemDetails/CatalogItem). */
export interface UserPublic {
  id: UUID
  name: string | null
  avatar_url: string | null
  rating: number | null
  reviews_count: number
  /** Дистанция до пользователя (в витрине каталога); null — неизвестна. */
  distance_m?: number | null
}

export interface Location {
  lat: number
  lon: number
  address_text?: string
}

export interface Wallet {
  total: number
  held: number
  available: number
}

export type UserStatus = 'active' | 'blocked'

/** Профиль текущего пользователя (GET /users/me). */
export interface UserProfile {
  id: UUID
  email: string
  phone: string | null
  name: string | null
  bio: string | null
  latitude: number | null
  longitude: number | null
  address_text: string | null
  role: string
  status: UserStatus
  wallet_total: number
  wallet_held: number
  rating: number | null
  reviews_count: number
  avatar_url?: string | null
}

export interface UserUpdate {
  name?: string
  avatar_url?: string
  bio?: string
}

export interface LocationUpdate {
  lat: number
  lon: number
  address_text: string
}

// ---------- Auth ----------

export interface TokenResponse {
  access_token: string
  refresh_token: string
  expires_in: number
  is_new_user: boolean
  user: UserPublic
}

// ---------- Категории ----------

export interface Category {
  id: UUID
  name: string
  slug: string
  description: string | null
  icon_url: string | null
  is_active?: boolean
  sort_order?: number
}

// ---------- Объявления ----------

/** Формат сделки: бесплатно | бартер | деньги. */
export type RentalFormat = 'free' | 'barter' | 'money'

export type ItemStatus = 'available' | 'booked' | 'rented' | 'hidden'

export interface Photo {
  id: UUID
  url: string
  is_main: boolean
  sort_order?: number
}

export interface Item {
  id: UUID
  title: string
  description: string | null
  category: Category
  deposit_amount: number
  /** Бэкенд принимает format при создании, но в ItemOut его пока не возвращает. */
  format?: RentalFormat
  status: ItemStatus
  owner: UserPublic
  main_photo_url: string | null
  distance_m?: number | null
}

export interface ItemDetails extends Item {
  photos?: Photo[]
}

/** Параметры GET /items/me (по docs/openapi.yaml: status, cursor, limit). */
export interface MyItemsQuery {
  status?: ItemStatus
  cursor?: string
  limit?: number
}

export interface ItemListResponse {
  items: Item[]
  next_cursor: string | null
}

export interface ItemCreate {
  title: string
  description: string
  category_id: UUID
  deposit_amount: number
  format: RentalFormat
}

export interface ItemUpdate {
  title?: string
  description?: string
  category_id?: UUID
  deposit_amount?: number
  format?: RentalFormat
}

// ---------- Каталог ----------

export type CatalogMode = 'local' | 'city'

/** Элемент каталога: Item + данные витрины. */
export interface CatalogItem extends Item {
  owner: UserPublic
  distance_m: number | null
  /** false — вещь из городского фолбэка (за пределами радиуса). */
  is_local?: boolean
}

export interface CatalogMeta {
  mode: CatalogMode
  /** Сколько всего вещей в радиусе (если бэк отдаёт). */
  total_in_radius?: number
  /** Бэкенд возвращает курсор следующей страницы внутри meta. */
  next_cursor?: string | null
}

export interface CatalogResponse {
  items: CatalogItem[]
  next_cursor?: string | null
  meta: CatalogMeta
}

/** Параметры GET /catalog — по docs/openapi.yaml. */
export type CatalogSort =
  | 'relevance'
  | 'distance'
  | 'newest'
  | 'rating'
  | 'price_asc'
  | 'price_desc'

export interface CatalogQuery {
  category_id?: UUID
  q?: string
  /** Радиус локальной выдачи в км (по умолчанию на бэке 1.5). */
  radius_km?: number
  mode?: CatalogMode
  sort?: CatalogSort
  /** Формат сделки — одиночный (мультивыбор форматов фильтруется на клиенте). */
  format?: RentalFormat
  /** Максимальный размер залога. */
  deposit_max?: number
  available_from?: ISODateTime
  available_to?: ISODateTime
  cursor?: string
  limit?: number
}

// ---------- Брони ----------

export type BookingStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'rented'
  | 'returned'
  | 'disputed'
  | 'cancelled'

export type BookingRole = 'renter' | 'owner'

export interface Booking {
  id: UUID
  item_id: UUID
  renter_id: UUID
  /** Бэкенд не возвращает owner_id в BookingOut; владелец определяется по item.owner.id. */
  owner_id?: UUID
  status: BookingStatus
  deposit_held_amount: number
  start_date: ISODateTime | null
  end_date: ISODateTime | null
  created_at: ISODateTime
}

/** Собирается на фронтенде из GET /bookings/{id}, GET /items/{id} и GET /users/{id}/public. */
export interface BookingDetails extends Booking {
  item: ItemDetails
  renter: UserPublic
  owner: UserPublic
  reviews?: Review[]
}

export interface BookingCreate {
  item_id: UUID
  start_date: ISODateTime
  end_date: ISODateTime
}

export type BookingAction =
  | 'approve'
  | 'reject'
  | 'cancel'
  | 'confirm-receipt'
  | 'refuse-on-inspection'
  | 'initiate-return'
  | 'confirm-return'

export type BookingIssueType = 'damage' | 'overdue' | 'other'

export interface BookingIssueCreate {
  issue_type: BookingIssueType
  reason: string
  evidence_photo_ids?: UUID[]
}

export interface BookingListQuery {
  as_role?: BookingRole
  status?: BookingStatus
  cursor?: string
}

export interface BookingListResponse {
  items: Booking[]
  next_cursor: string | null
}

// ---------- Чат ----------

export interface Message {
  id: UUID
  sender_id: UUID
  content: string
  is_read: boolean
  created_at: ISODateTime
}

export interface MessageListResponse {
  items: Message[]
  next_cursor: string | null
}

export interface UnreadCountResponse {
  total_unread: number
}

// ---------- Отзывы ----------

export interface Review {
  id: UUID
  booking_id: UUID
  reviewer_id: UUID
  reviewee_id: UUID
  rating: number
  comment: string | null
  is_visible: boolean
  created_at: ISODateTime
}

export interface ReviewCreate {
  rating: number
  comment?: string
}

// ---------- Кошелёк ----------

export type TransactionType = 'deposit' | 'withdrawal' | 'hold' | 'release' | 'charge'

export interface Transaction {
  id: UUID
  type: TransactionType
  amount: number
  booking_id: UUID | null
  created_at: ISODateTime
}

export interface TransactionListResponse {
  items: Transaction[]
  next_cursor: string | null
}

// ---------- Уведомления ----------

export type NotificationType =
  | 'new_booking'
  | 'booking_approved'
  | 'booking_rejected'
  | 'booking_cancelled'
  | 'message'
  | 'return_reminder'
  | 'dispute_update'
  | 'review_reminder'
  | 'ban'

export interface Notification {
  id: UUID
  type: NotificationType
  message: string
  is_read: boolean
  created_at: ISODateTime
}

export interface NotificationListResponse {
  items: Notification[]
  next_cursor: string | null
}
