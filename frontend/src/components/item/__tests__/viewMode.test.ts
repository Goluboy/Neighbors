import { describe, expect, it } from 'vitest'
import type { ItemDetails } from '../../../api/types'
import { getItemViewMode } from '../viewMode'
import { makeItemDetails } from './fixtures'

const item: ItemDetails = makeItemDetails({ ownerId: 'owner-1' })

describe('getItemViewMode', () => {
  it('owner — когда текущий пользователь владелец вещи', () => {
    expect(getItemViewMode(item, 'owner-1')).toBe('owner')
  })

  it('renter — когда текущий пользователь другой', () => {
    expect(getItemViewMode(item, 'user-2')).toBe('renter')
  })

  it('renter — когда пользователь не авторизован', () => {
    expect(getItemViewMode(item, null)).toBe('renter')
  })
})
