import type { CatalogItem, CatalogQuery, RentalFormat } from '../../api/types'

/**
 * Состояние фильтров каталога. Часть фильтров уходит в GET /catalog
 * (radius_km/mode, deal_type при одиночном выборе, deposit_max),
 * часть контракт не поддерживает и применяется на клиенте
 * (мультивыбор форматов, диапазон цены, минимум залога) — см. filters.ts/buildCatalogQuery.
 */
export interface CatalogFilters {
  /** Радиус локальной выдачи в км; null — «Весь город» (mode=city, без radius_km). */
  radiusKm: number | null
  /** Выбранные форматы сделки; пустой список — любые. */
  dealTypes: RentalFormat[]
  /** Диапазон цены за день; null — без ограничения с этой стороны. */
  priceMin: number | null
  priceMax: number | null
  /** Диапазон залога; null — без ограничения с этой стороны. */
  depositMin: number | null
  depositMax: number | null
}

export const DEFAULT_FILTERS: CatalogFilters = {
  radiusKm: 1,
  dealTypes: [],
  priceMin: null,
  priceMax: null,
  depositMin: null,
  depositMax: null,
}

export const MAX_RADIUS_KM = 10
export const MAX_PRICE = 5000
export const MAX_DEPOSIT = 5000

/**
 * Собирает серверные параметры GET /catalog из фильтров.
 * Мультивыбор форматов в контракте не выражается (deal_type — одиночный),
 * поэтому при нескольких выбранных форматах параметр не отправляется —
 * эти фильтры применяются на клиенте (applyClientFilters).
 */
export function buildCatalogQuery(
  filters: CatalogFilters,
  q: string | undefined,
  categoryId: string | null | undefined,
  limit: number,
  cursor?: string,
): CatalogQuery {
  const query: CatalogQuery = { limit }

  if (q !== undefined && q !== '') {
    query.q = q
  }
  if (categoryId) {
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
    query.deal_type = filters.dealTypes[0]
  }

  if (filters.depositMax !== null) {
    query.deposit_max = filters.depositMax
  }

  return query
}

/** Клиентские фильтры: мультивыбор форматов, диапазон цены (только money), диапазон залога. */
export function applyClientFilters(
  items: CatalogItem[],
  filters: CatalogFilters,
): CatalogItem[] {
  return items.filter((item) => {
    if (filters.dealTypes.length > 0 && !filters.dealTypes.includes(item.deal_type)) {
      return false
    }
    if (
      (filters.priceMin !== null || filters.priceMax !== null) &&
      item.deal_type === 'money' &&
      item.price_per_day !== null
    ) {
      if (filters.priceMin !== null && item.price_per_day < filters.priceMin) {
        return false
      }
      if (filters.priceMax !== null && item.price_per_day > filters.priceMax) {
        return false
      }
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
    filters.priceMin === null &&
    filters.priceMax === null &&
    filters.depositMin === null &&
    filters.depositMax === null
  )
}
