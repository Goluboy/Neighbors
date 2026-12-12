import { describe, expect, it } from 'vitest'
import {
  buildUserUpdate,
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
  it('отправляет name и bio (UserUpdate по openapi)', () => {
    expect(buildUserUpdate({ name: ' Анна ', bio: 'Люблю кататься' })).toEqual({
      name: 'Анна',
      bio: 'Люблю кататься',
    })
  })
})
