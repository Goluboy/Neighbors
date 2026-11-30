import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearTokens, setTokens } from '../../auth/storage'
import { setUnauthorizedHandler } from '../client'
import { ApiError } from '../errors'

/** Заглушка fetch: возвращает Response по заданным параметрам. */
function mockFetchOnce(
  status: number,
  body: unknown,
  init: { contentType?: string } = {},
) {
  const serialized = typeof body === 'string' ? body : JSON.stringify(body)
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(serialized, {
      status,
      headers: { 'Content-Type': init.contentType ?? 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('request', () => {
  beforeEach(() => {
    localStorage.clear()
    setTokens('access-1', 'refresh-1')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    clearTokens()
    setUnauthorizedHandler(undefined)
  })

  it('успешный ответ: парсит JSON и возвращает данные', async () => {
    const fetchMock = mockFetchOnce(200, { id: 'abc', name: 'Дрель' })

    const { request } = await import('../client')
    const data = await request<{ id: string; name: string }>('/items/abc')

    expect(data).toEqual({ id: 'abc', name: 'Дрель' })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/items/abc')
    expect(init.method).toBe('GET')
  })

  it('добавляет Authorization: Bearer из storage', async () => {
    const fetchMock = mockFetchOnce(200, { ok: true })

    const { request } = await import('../client')
    await request('/users/me')

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>)['Authorization']).toBe(
      'Bearer access-1',
    )
  })

  it('GET без тела не ставит Content-Type', async () => {
    const fetchMock = mockFetchOnce(200, { ok: true })

    const { request } = await import('../client')
    await request('/categories')

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
  })

  it('сериализует body в JSON и ставит Content-Type', async () => {
    const fetchMock = mockFetchOnce(201, { id: 'new' })

    const { request } = await import('../client')
    await request('/items', { method: 'POST', body: { title: 'Дрель' } })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(init.body).toBe(JSON.stringify({ title: 'Дрель' }))
    expect((init.headers as Record<string, string>)['Content-Type']).toBe(
      'application/json',
    )
  })

  it('не-2xx со стандартным телом бросает ApiError с полями', async () => {
    mockFetchOnce(404, {
      error: { code: 'item_not_found', message: 'Объявление не найдено' },
    })

    const { request } = await import('../client')
    await expect(request('/items/abc')).rejects.toMatchObject({
      status: 404,
      code: 'item_not_found',
      message: 'Объявление не найдено',
    })
  })

  it('ошибка — это ApiError', async () => {
    mockFetchOnce(400, { error: { code: 'bad_request', message: 'nope' } })

    const { request } = await import('../client')
    await expect(request('/items')).rejects.toBeInstanceOf(ApiError)
  })

  it('401: очищает токены и вызывает onUnauthorized', async () => {
    mockFetchOnce(401, {
      error: { code: 'unauthorized', message: 'Token expired' },
    })
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)

    const { request } = await import('../client')
    await expect(request('/users/me')).rejects.toBeInstanceOf(ApiError)

    expect(localStorage.getItem('neighbors.access_token')).toBeNull()
    expect(localStorage.getItem('neighbors.refresh_token')).toBeNull()
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('401 при нестандартном теле — токены всё равно очищены', async () => {
    mockFetchOnce(401, 'Unauthorized', { contentType: 'text/plain' })
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)

    const { request } = await import('../client')
    await expect(request('/users/me')).rejects.toMatchObject({ code: 'unknown' })

    expect(localStorage.getItem('neighbors.access_token')).toBeNull()
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })
})
