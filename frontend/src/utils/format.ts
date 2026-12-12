/**
 * Чистые функции форматирования для каталога (цены, залог, расстояние, склонения)
 * и чатов (статусы и даты брони, время сообщений).
 * Все строки — на русском, по макетам Figma.
 */
import type { BookingStatus } from '../api/types'

/** Русское склонение слова «вещь»: 1 вещь / 2–4 вещи / 5–20 вещей. */
export function pluralizeThings(count: number): string {
  const mod100 = Math.abs(count) % 100
  const mod10 = mod100 % 10
  if (mod100 >= 11 && mod100 <= 14) {
    return 'вещей'
  }
  if (mod10 === 1) {
    return 'вещь'
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return 'вещи'
  }
  return 'вещей'
}

/** Русское склонение по формам [одна, две-четыре, пять-двадцать]. */
export function pluralize(count: number, forms: [string, string, string]): string {
  const mod100 = Math.abs(count) % 100
  const mod10 = mod100 % 10
  if (mod100 >= 11 && mod100 <= 14) {
    return forms[2]
  }
  if (mod10 === 1) {
    return forms[0]
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return forms[1]
  }
  return forms[2]
}

/** Русское склонение слова «отзыв»: 1 отзыв / 2–4 отзыва / 5–20 отзывов. */
export function pluralizeReviews(count: number): string {
  return pluralize(count, ['отзыв', 'отзыва', 'отзывов'])
}

/**
 * Расстояние в человекочитаемом виде: до 1000 м — метры («250 м»),
 * дальше — километры с одним знаком после запятой («1,5 км»).
 * null (расстояние неизвестно) — пустая строка.
 */
export function formatDistance(meters: number | null): string {
  if (meters === null) {
    return ''
  }
  if (meters < 1000) {
    return `${meters} м`
  }
  const km = Math.round((meters / 1000) * 10) / 10
  const kmText = Number.isInteger(km) ? String(km) : String(km).replace('.', ',')
  return `${kmText} км`
}

/** Подпись чипа формата на фото карточки: free → «Бесплатно», barter → «Бартер», money → «Аренда». */
export function formatDealBadge(dealType: 'free' | 'barter' | 'money'): string {
  switch (dealType) {
    case 'free':
      return 'Бесплатно'
    case 'barter':
      return 'Бартер'
    case 'money':
      return 'Аренда'
  }
}

/** Цена в строке карточки: free → «Бесплатно», barter → «Бартер», money → «{цена} ₽/день». */
export function formatPrice(
  dealType: 'free' | 'barter' | 'money',
  pricePerDay: number | null,
): string {
  if (dealType === 'money') {
    return pricePerDay === null ? '' : `${pricePerDay} ₽/день`
  }
  return formatDealBadge(dealType)
}

/** Залог в строке карточки: «Залог {N} ₽». */
export function formatDeposit(amount: number): string {
  return `Залог ${amount} ₽`
}

/** Русская подпись статуса брони (макеты чата 2026-35/42/49). */
export function formatBookingStatus(status: BookingStatus): string {
  switch (status) {
    case 'pending':
      return 'Ожидает подтверждения'
    case 'approved':
      return 'Забронировано'
    case 'rejected':
      return 'Отклонено'
    case 'rented':
      return 'В аренде'
    case 'returned':
      return 'Завершено'
    case 'disputed':
      return 'Спор'
    case 'cancelled':
      return 'Отменено'
  }
}

/** День и короткий месяц в UTC: «4 дек.». */
function formatDayMonth(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

/**
 * Диапазон дат брони: один день — «4 дек.»; один месяц — «4–6 дек.»;
 * разные месяцы — «30 дек. – 2 янв.».
 */
export function formatBookingDates(startIso: string, endIso: string): string {
  const start = new Date(startIso)
  const end = new Date(endIso)
  const startDay = start.toLocaleDateString('ru-RU', { day: 'numeric', timeZone: 'UTC' })
  const sameDay = start.toDateString() === end.toDateString()
  const sameMonth =
    start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth()
  if (sameDay) {
    return formatDayMonth(startIso)
  }
  if (sameMonth) {
    return `${startDay}–${formatDayMonth(endIso)}`
  }
  return `${formatDayMonth(startIso)} – ${formatDayMonth(endIso)}`
}

/** Время сообщения «ЧЧ:ММ» (UTC, чтобы не зависеть от зоны прогона). */
export function formatMessageTime(iso: string): string {
  const hours = String(new Date(iso).getUTCHours()).padStart(2, '0')
  const minutes = String(new Date(iso).getUTCMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}
