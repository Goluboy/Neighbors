import { describe, expect, it } from 'vitest'
import type { Item } from '../../../api/types'
import { ACTIVE_TAB, HIDDEN_TAB, isActiveItem, mineQueryFor } from '../tabs'

function item(status: Item['status']): Item {
  return {
    id: 'item-1',
    title: 'Дрель',
    description: '',
    category: {
      id: 'cat-1',
      name: 'Ремонт',
      slug: 'repair',
      description: null,
      icon_url: null,
    },
    deposit_amount: 0,
    format: 'free',
    status,
    main_photo_url: null,
    owner: {
      id: 'owner-1',
      name: 'Владелец',
      avatar_url: null,
      rating: null,
      reviews_count: 0,
    },
  }
}

describe('маппинг табов «Моих вещей» на статусы контракта', () => {
  it('таб «Активные» запрашивает все вещи (без status) — booked/rented тоже активные', () => {
    expect(mineQueryFor(ACTIVE_TAB)).toEqual({})
    expect(ACTIVE_TAB.label).toBe('Активные')
  })

  it('таб «Скрытые» запрашивает status=hidden (контракт: itemsApi.hide → hidden)', () => {
    expect(mineQueryFor(HIDDEN_TAB)).toEqual({ status: 'hidden' })
    expect(HIDDEN_TAB.label).toBe('Скрытые')
  })

  it('isActiveItem: скрытая вещь не активна, остальные активны', () => {
    expect(isActiveItem(item('available'))).toBe(true)
    expect(isActiveItem(item('booked'))).toBe(true)
    expect(isActiveItem(item('rented'))).toBe(true)
    expect(isActiveItem(item('hidden'))).toBe(false)
  })
})
