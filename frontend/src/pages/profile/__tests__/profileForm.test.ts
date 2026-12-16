import { describe, expect, it } from 'vitest'
import {
  buildLocationUpdate,
  buildUserUpdate,
  DEFAULT_LOCATION,
  validateLocationForm,
  validateProfileForm,
} from '../profileForm'

describe('валидация формы профиля', () => {
  it('пустое имя — ошибка', () => {
    expect(validateProfileForm({ name: '   ', bio: 'ок' })).toEqual({
      name: 'Укажите имя',
    })
  })

  it('заполненные поля ошибок не дают', () => {
    expect(validateProfileForm({ name: 'Анна', bio: '' })).toEqual({})
  })
})

describe('валидация формы локации', () => {
  it('пустой адрес — ошибка', () => {
    expect(validateLocationForm({ addressText: ' ' })).toEqual({
      addressText: 'Укажите адрес',
    })
  })

  it('заполненный адрес ошибок не даёт', () => {
    expect(validateLocationForm({ addressText: 'г. Екатеринбург, ул. Ленина, 1' })).toEqual({})
  })
})

describe('buildUserUpdate', () => {
  it('отправляет name и bio', () => {
    expect(buildUserUpdate({ name: ' Анна ', bio: 'Люблю кататься' })).toEqual({
      name: 'Анна',
      bio: 'Люблю кататься',
    })
  })
})

describe('buildLocationUpdate', () => {
  it('использует плоские координаты профиля, когда они заданы', () => {
    expect(
      buildLocationUpdate(
        { addressText: ' г. Екатеринбург, ул. Мира, 5 ' },
        { latitude: 56.85, longitude: 60.61 },
      ),
    ).toEqual({ lat: 56.85, lon: 60.61, address_text: 'г. Екатеринбург, ул. Мира, 5' })
  })

  it('без координат в профиле подставляет координаты по умолчанию', () => {
    expect(buildLocationUpdate({ addressText: 'Екатеринбург' }, null)).toEqual({
      lat: DEFAULT_LOCATION.lat,
      lon: DEFAULT_LOCATION.lon,
      address_text: 'Екатеринбург',
    })
  })
})
