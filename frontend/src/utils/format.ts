/**
 * Чистые функции форматирования для каталога (цены, залог, расстояние, склонения).
 * Все строки — на русском, по макетам Figma.
 */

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
