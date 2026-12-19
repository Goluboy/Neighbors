import { describe, expect, it } from 'vitest'
import { cityFromAddress, cityFromProfile, DEFAULT_CITY } from '../city'
import type { UserProfile } from '../../api/types'

function profileWith(addressText: string | null): Pick<UserProfile, 'address_text'> {
  return { address_text: addressText }
}

describe('город для Location selector и CatalogPage', () => {
  it('без профиля или без адреса — заглушка', () => {
    expect(cityFromProfile(null)).toBe(DEFAULT_CITY)
    expect(cityFromProfile(profileWith(null))).toBe(DEFAULT_CITY)
    expect(cityFromProfile(profileWith('г. Верхняя Пышма, ул. Ленина, 1'))).toBe('Верхняя Пышма')
  })

  it('берёт первую часть адреса до запятой, отрезая префикс «г.»', () => {
    expect(cityFromAddress('г. Екатеринбург, ул. Ленина, 1')).toBe('Екатеринбург')
    expect(cityFromAddress('Екатеринбург, ул. Ленина, 1')).toBe('Екатеринбург')
  })

  it('адрес без запятой — весь адрес как город', () => {
    expect(cityFromAddress('Верхняя Пышма')).toBe('Верхняя Пышма')
  })

  it('пустой адрес — заглушка', () => {
    expect(cityFromAddress('')).toBe(DEFAULT_CITY)
    expect(cityFromAddress(undefined)).toBe(DEFAULT_CITY)
  })
})
