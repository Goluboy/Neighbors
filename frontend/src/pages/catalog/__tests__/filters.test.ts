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
    id: 1,
    title: 'Дрель',
    description: '',
    category: {
      id: 1,
      name: 'Ремонт',
      slug: 'repair',
      description: null,
      icon_url: null,
    },
    deposit_amount: 0,
    format: 'free',
    status: 'available',
    main_photo_url: null,
    owner: {
      id: 2,
      name: 'Сосед',
      avatar_url: null,
      rating: 5,
      reviews_count: 3,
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

  it('один выбранный формат уходит в format', () => {
    const filters: CatalogFilters = { ...DEFAULT_FILTERS, dealTypes: ['barter'] }
    expect(buildCatalogQuery(filters, undefined, undefined, 8).format).toBe('barter')
  })

  it('несколько форматов в query не уходят (фильтруются на клиенте)', () => {
    const filters: CatalogFilters = { ...DEFAULT_FILTERS, dealTypes: ['free', 'barter'] }
    expect(buildCatalogQuery(filters, undefined, undefined, 8).format).toBeUndefined()
  })

  it('depositMax уходит в deposit_max', () => {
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
  it('мультивыбор форматов оставляет только совпадающие (отсутствие format считается free)', () => {
    const items = [
      makeItem({ id: 'a', format: 'free' }),
      makeItem({ id: 'b', format: 'money' }),
      makeItem({ id: 'c', format: 'barter' }),
      makeItem({ id: 'd', format: undefined }),
    ]
    const result = applyClientFilters(items, { ...DEFAULT_FILTERS, dealTypes: ['free', 'barter'] })
    expect(result.map((item) => item.id)).toEqual(['a', 'c', 'd'])
  })

  it('пустой список форматов не фильтрует', () => {
    const items = [makeItem({ id: 'a', format: 'barter' })]
    expect(applyClientFilters(items, DEFAULT_FILTERS)).toHaveLength(1)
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
