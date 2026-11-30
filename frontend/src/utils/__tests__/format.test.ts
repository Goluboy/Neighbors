import { describe, expect, it } from 'vitest'
import {
  formatDealBadge,
  formatDeposit,
  formatDistance,
  formatPrice,
  pluralizeThings,
} from '../format'

describe('pluralizeThings', () => {
  it('выбирает «вещь» для 1, 21, 101', () => {
    expect(pluralizeThings(1)).toBe('вещь')
    expect(pluralizeThings(21)).toBe('вещь')
    expect(pluralizeThings(101)).toBe('вещь')
  })

  it('выбирает «вещи» для 2–4, 22–24', () => {
    expect(pluralizeThings(2)).toBe('вещи')
    expect(pluralizeThings(4)).toBe('вещи')
    expect(pluralizeThings(22)).toBe('вещи')
    expect(pluralizeThings(24)).toBe('вещи')
  })

  it('выбирает «вещей» для 5–20 и окончаний на 11–14', () => {
    expect(pluralizeThings(5)).toBe('вещей')
    expect(pluralizeThings(11)).toBe('вещей')
    expect(pluralizeThings(12)).toBe('вещей')
    expect(pluralizeThings(14)).toBe('вещей')
    expect(pluralizeThings(20)).toBe('вещей')
    expect(pluralizeThings(111)).toBe('вещей')
  })
})

describe('formatDistance', () => {
  it('метры до 1000 выводит как «{N} м»', () => {
    expect(formatDistance(0)).toBe('0 м')
    expect(formatDistance(250)).toBe('250 м')
    expect(formatDistance(999)).toBe('999 м')
  })

  it('от 1000 выводит километры', () => {
    expect(formatDistance(1000)).toBe('1 км')
    expect(formatDistance(1500)).toBe('1,5 км')
    expect(formatDistance(1250)).toBe('1,3 км')
  })

  it('для null возвращает пустую строку', () => {
    expect(formatDistance(null)).toBe('')
  })
})

describe('formatDealBadge', () => {
  it('подпись чипа на карточке по формату сделки', () => {
    expect(formatDealBadge('free')).toBe('Бесплатно')
    expect(formatDealBadge('barter')).toBe('Бартер')
    expect(formatDealBadge('money')).toBe('Аренда')
  })
})

describe('formatPrice', () => {
  it('free — «Бесплатно»', () => {
    expect(formatPrice('free', null)).toBe('Бесплатно')
  })

  it('barter — «Бартер»', () => {
    expect(formatPrice('barter', null)).toBe('Бартер')
  })

  it('money — «{цена} ₽/день»', () => {
    expect(formatPrice('money', 150)).toBe('150 ₽/день')
  })

  it('money без цены — пустая строка', () => {
    expect(formatPrice('money', null)).toBe('')
  })
})

describe('formatDeposit', () => {
  it('«Залог {N} ₽»', () => {
    expect(formatDeposit(1000)).toBe('Залог 1000 ₽')
    expect(formatDeposit(0)).toBe('Залог 0 ₽')
  })
})
