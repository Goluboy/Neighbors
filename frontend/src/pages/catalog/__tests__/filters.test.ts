import { describe, expect, it } from 'vitest'
import type { CatalogItem } from '../../../api/types'
import {
  DEFAULT_FILTERS,
  applyClientFilters,
  buildCatalogQuery,
  filtersAreDefault,
  type CatalogFilters,
} from '../filters'

function makeItem(overrides: Partial<CatalogItem>): CatalogItem {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    owner_id: '00000000-0000-0000-0000-000000000002',
    category_id: '00000000-0000-0000-0000-000000000003',
    title: 'Дрель',
    description: '',
    deposit_amount: 0,
    deal_type: 'free',
    price_per_day: null,
    status: 'available',
    main_photo_url: null,
    created_at: '2026-01-01T00:00:00Z',
    owner: {
      id: '00000000-0000-0000-0000-000000000002',
      name: 'Сосед',
      avatar_url: null,
      rating: 5,
      reviews_count: 3,
      distance_m: null,
    },
    distance_m: null,
    ...overrides,
  }
}

describe('buildCatalogQuery', () => {
  it('по умолчанию — local с радиусом 1 км, без лишних параметров', () => {
    expect(buildCatalogQuery(DEFAULT_FILTERS, 'q', null, 8)).toEqual({
      q: 'q',
      mode: 'local',
      radius_km: 1,
      limit: 8,
    })
  })

  it('radiusKm = null — режим city без radius_km', () => {
    const query = buildCatalogQuery({ ...DEFAULT_FILTERS, radiusKm: null }, undefined, undefined, 8)
    expect(query.mode).toBe('city')
    expect(query.radius_km).toBeUndefined()
  })

  it('один выбранный формат уходит в deal_type', () => {
    const filters: CatalogFilters = { ...DEFAULT_FILTERS, dealTypes: ['barter'] }
    expect(buildCatalogQuery(filters, undefined, undefined, 8).deal_type).toBe('barter')
  })

  it('несколько форматов в query не уходят (фильтруются на клиенте)', () => {
    const filters: CatalogFilters = { ...DEFAULT_FILTERS, dealTypes: ['free', 'money'] }
    expect(buildCatalogQuery(filters, undefined, undefined, 8).deal_type).toBeUndefined()
  })

  it('depositMax ниже максимума уходит в deposit_max', () => {
    const filters: CatalogFilters = { ...DEFAULT_FILTERS, depositMax: 2000 }
    expect(buildCatalogQuery(filters, undefined, undefined, 8).deposit_max).toBe(2000)
  })

  it('категория и курсор подставляются', () => {
    const query = buildCatalogQuery(DEFAULT_FILTERS, undefined, 'cat-1', 8)
    expect(query.category_id).toBe('cat-1')
    expect(query.cursor).toBeUndefined()

    const withCursor = buildCatalogQuery(DEFAULT_FILTERS, undefined, undefined, 8, 'cur-2')
    expect(withCursor.cursor).toBe('cur-2')
  })
})

describe('applyClientFilters', () => {
  it('мультивыбор форматов оставляет только совпадающие', () => {
    const items = [
      makeItem({ id: 'a', deal_type: 'free' }),
      makeItem({ id: 'b', deal_type: 'money' }),
      makeItem({ id: 'c', deal_type: 'barter' }),
    ]
    const result = applyClientFilters(items, { ...DEFAULT_FILTERS, dealTypes: ['free', 'barter'] })
    expect(result.map((item) => item.id)).toEqual(['a', 'c'])
  })

  it('пустой список форматов не фильтрует', () => {
    const items = [makeItem({ id: 'a', deal_type: 'money' })]
    expect(applyClientFilters(items, DEFAULT_FILTERS)).toHaveLength(1)
  })

  it('ценовой диапазон фильтрует только money-вещи', () => {
    const items = [
      makeItem({ id: 'free', deal_type: 'free', price_per_day: null }),
      makeItem({ id: 'cheap', deal_type: 'money', price_per_day: 100 }),
      makeItem({ id: 'costly', deal_type: 'money', price_per_day: 900 }),
    ]
    const result = applyClientFilters(items, { ...DEFAULT_FILTERS, priceMin: 200, priceMax: 500 })
    expect(result.map((item) => item.id)).toEqual(['free'])
  })

  it('диапазон залога фильтрует по deposit_amount', () => {
    const items = [
      makeItem({ id: 'no', deposit_amount: 0 }),
      makeItem({ id: 'mid', deposit_amount: 1000 }),
      makeItem({ id: 'big', deposit_amount: 4000 }),
    ]
    const result = applyClientFilters(items, {
      ...DEFAULT_FILTERS,
      depositMin: 500,
      depositMax: 2000,
    })
    expect(result.map((item) => item.id)).toEqual(['mid'])
  })
})

describe('filtersAreDefault', () => {
  it('определяет дефолтные и изменённые фильтры', () => {
    expect(filtersAreDefault(DEFAULT_FILTERS)).toBe(true)
    expect(filtersAreDefault({ ...DEFAULT_FILTERS, dealTypes: ['free'] })).toBe(false)
    expect(filtersAreDefault({ ...DEFAULT_FILTERS, radiusKm: null })).toBe(false)
  })
})
