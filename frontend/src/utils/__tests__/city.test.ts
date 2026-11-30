import { describe, expect, it } from 'vitest'
import { cityFromAddress, cityFromProfile, DEFAULT_CITY } from '../city'
import type { UserProfile } from '../../api/types'

function profileWith(location: UserProfile['location']): Pick<UserProfile, 'location'> {
  return { location }
}

describe('город для Location selector и CatalogPage', () => {
  it('без профиля или без локации — заглушка', () => {
    expect(cityFromProfile(null)).toBe(DEFAULT_CITY)
    expect(cityFromProfile(profileWith(null))).toBe(DEFAULT_CITY)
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
