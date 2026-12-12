import { describe, expect, it } from 'vitest'
import { ApiError, parseApiError } from '../errors'

describe('parseApiError', () => {
  it('парсит стандартный формат { error: { code, message } }', () => {
    const err = parseApiError(404, {
      error: { code: 'item_not_found', message: 'Объявление не найдено' },
    })
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(404)
    expect(err.code).toBe('item_not_found')
    expect(err.message).toBe('Объявление не найдено')
  })

  it('при пустом теле ставит code=unknown', () => {
    const err = parseApiError(500, null)
    expect(err.status).toBe(500)
    expect(err.code).toBe('unknown')
    expect(err.message.length).toBeGreaterThan(0)
  })

  it('при непарсируемом теле (строка) ставит code=unknown', () => {
    const err = parseApiError(502, '<html>Bad Gateway</html>')
    expect(err.status).toBe(502)
    expect(err.code).toBe('unknown')
  })

  it('при теле без поля error ставит code=unknown', () => {
    const err = parseApiError(400, { detail: 'bad' })
    expect(err.status).toBe(400)
    expect(err.code).toBe('unknown')
  })

  it('при частичном error (без message) подставляет запасное сообщение', () => {
    const err = parseApiError(409, { error: { code: 'conflict' } })
    expect(err.status).toBe(409)
    expect(err.code).toBe('conflict')
    expect(err.message.length).toBeGreaterThan(0)
  })
})
