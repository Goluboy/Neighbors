import { describe, expect, it } from 'vitest'
import type { Item } from '../../../api/types'
import { ACTIVE_TAB, HIDDEN_TAB, isActiveItem, mineQueryFor } from '../tabs'

function item(status: Item['status']): Item {
  return {
    id: 'item-1',
    owner_id: 'owner-1',
    category_id: 'cat-1',
    title: 'Дрель',
    description: '',
    deposit_amount: 0,
    deal_type: 'free',
    price_per_day: null,
    status,
    main_photo_url: null,
    created_at: '2026-01-01T00:00:00Z',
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
