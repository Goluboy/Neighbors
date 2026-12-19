import type { CatalogItem, CatalogQuery, RentalFormat } from '../../api/types'

/**
 * Состояние фильтров каталога. Радиус и режим уходят в GET /catalog,
 * формат и диапазон залога дополнительно применяются на клиенте,
 * так как текущий бэкенд их в выдаче не фильтрует.
 */
export interface CatalogFilters {
  /** Радиус локальной выдачи в км; null — «Весь город» (mode=city, без radius_km). */
  radiusKm: number | null
  /** Выбранные форматы сделки; пустой список — любые. */
  dealTypes: RentalFormat[]
  /** Диапазон залога; null — без ограничения с этой стороны. */
  depositMin: number | null
  depositMax: number | null
}

export const DEFAULT_FILTERS: CatalogFilters = {
  radiusKm: 1,
  dealTypes: [],
  depositMin: null,
  depositMax: null,
}

export const MAX_RADIUS_KM = 10
export const MAX_DEPOSIT = 5000

/** Собирает параметры GET /catalog из фильтров. */
export function buildCatalogQuery(
  filters: CatalogFilters,
  q: string | undefined,
  categoryId: string | number | null | undefined,
  limit: number,
  cursor?: string,
): CatalogQuery {
  const query: CatalogQuery = { limit }

  if (q !== undefined && q !== '') {
    query.q = q
  }
  if (categoryId !== undefined && categoryId !== null && categoryId !== '') {
    query.category_id = categoryId
  }
  if (cursor) {
    query.cursor = cursor
  }

  if (filters.radiusKm === null) {
    query.mode = 'city'
  } else {
    query.mode = 'local'
    query.radius_km = filters.radiusKm
  }

  if (filters.dealTypes.length === 1) {
    query.format = filters.dealTypes[0]
  }

  if (filters.depositMax !== null) {
    query.deposit_max = filters.depositMax
  }

  return query
}

/** Клиентские фильтры: форматы (включая мультивыбор) и диапазон залога. */
export function applyClientFilters(
  items: CatalogItem[],
  filters: CatalogFilters,
): CatalogItem[] {
  return items.filter((item) => {
    if (filters.dealTypes.length > 0 && !filters.dealTypes.includes(item.format ?? 'free')) {
      return false
    }
    if (filters.depositMin !== null && item.deposit_amount < filters.depositMin) {
      return false
    }
    if (filters.depositMax !== null && item.deposit_amount > filters.depositMax) {
      return false
    }
    return true
  })
}

/** Все фильтры в значениях по умолчанию? (для подсветки/сброса). */
export function filtersAreDefault(filters: CatalogFilters): boolean {
  return (
    filters.radiusKm === DEFAULT_FILTERS.radiusKm &&
    filters.dealTypes.length === 0 &&
    filters.depositMin === null &&
    filters.depositMax === null
  )
}
