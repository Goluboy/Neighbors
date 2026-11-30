import { describe, expect, it } from 'vitest'
import { MOCK_ACCESS_TOKEN, MOCK_CODE, MOCK_PHONE, mockLogin } from '../mockAuth'

describe('mockLogin (VITE_MOCK_AUTH=1, без бэкенда)', () => {
  it('принимает правильный код и возвращает токены с мок-пользователем', () => {
    const tokens = mockLogin(MOCK_PHONE, MOCK_CODE)
    expect(tokens.access_token).toBe(MOCK_ACCESS_TOKEN)
    expect(tokens.refresh_token).toBe(MOCK_ACCESS_TOKEN)
    expect(tokens.expires_in).toBeGreaterThan(0)
    expect(tokens.is_new_user).toBe(false)
    expect(tokens.user.name).toBe('Тестовый сосед')
    expect(tokens.user.id).not.toBe('')
  })

  it('отклоняет неправильный код', () => {
    expect(() => mockLogin(MOCK_PHONE, '9999')).toThrow('1234')
  })
})
