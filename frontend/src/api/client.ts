import { clearTokens, getAccessToken } from '../auth/storage'
import { parseApiError } from './errors'

/**
 * Базовый URL API: '' — относительные пути (в dev уходят через Vite-прокси на :8000),
 * VITE_API_BASE_URL переопределяет (см. .env.example).
 */
const API_BASE: string = import.meta.env.VITE_API_BASE_URL ?? ''

/** Действие при 401 по умолчанию: очистить токены и перейти на /login (простой relogin). */
function defaultUnauthorizedHandler(): void {
  clearTokens()
  window.location.assign('/login')
}

let unauthorizedHandler: () => void = defaultUnauthorizedHandler

/** Подменяет обработчик 401 (для тестов и для AuthContext). undefined возвращает значение по умолчанию. */
export function setUnauthorizedHandler(handler?: () => void): void {
  unauthorizedHandler = handler ?? defaultUnauthorizedHandler
}

export type QueryParams = Record<
  string,
  string | number | boolean | undefined | null
>

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  params?: QueryParams
}

function buildUrl(path: string, params?: QueryParams): string {
  const search = new URLSearchParams()
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        search.set(key, String(value))
      }
    }
  }
  const queryString = search.toString()
  return `${API_BASE}${path}${queryString ? `?${queryString}` : ''}`
}

/**
 * Единая точка запросов к API.
 * - GET без тела не отправляет Content-Type;
 * - body сериализуется в JSON;
 * - Authorization: Bearer из token storage (если токен есть);
 * - не-2xx бросает ApiError (формат { error: { code, message } }, иначе code='unknown');
 * - 401 дополнительно очищает токены и вызывает обработчик (по умолчанию — редирект на /login).
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, params } = options

  const requestHeaders: Record<string, string> = { ...headers }
  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json'
  }
  const token = getAccessToken()
  if (token) {
    requestHeaders['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(buildUrl(path, params), {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    let parsed: unknown = null
    try {
      parsed = await response.json()
    } catch {
      // тело отсутствует или не JSON — code будет 'unknown'
    }
    const error = parseApiError(response.status, parsed)
    if (response.status === 401) {
      clearTokens()
      unauthorizedHandler()
    }
    throw error
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}
