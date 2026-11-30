import { beforeEach, describe, expect, it } from 'vitest'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '../storage'

describe('token storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('setTokens сохраняет access и refresh, getAccessToken/getRefreshToken читают', () => {
    setTokens('a-1', 'r-1')
    expect(getAccessToken()).toBe('a-1')
    expect(getRefreshToken()).toBe('r-1')
    expect(localStorage.getItem('neighbors.access_token')).toBe('a-1')
    expect(localStorage.getItem('neighbors.refresh_token')).toBe('r-1')
  })

  it('при отсутствии токенов возвращает null', () => {
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
  })

  it('setTokens перезаписывает предыдущие значения', () => {
    setTokens('a-1', 'r-1')
    setTokens('a-2', 'r-2')
    expect(getAccessToken()).toBe('a-2')
    expect(getRefreshToken()).toBe('r-2')
  })

  it('clearTokens удаляет оба ключа', () => {
    setTokens('a-1', 'r-1')
    clearTokens()
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
    expect(localStorage.getItem('neighbors.access_token')).toBeNull()
    expect(localStorage.getItem('neighbors.refresh_token')).toBeNull()
  })
})
