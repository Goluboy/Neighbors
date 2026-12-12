/** Ошибки API в формате контракта: { "error": { "code": string, "message": string } }. */

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/**
 * Разбирает тело не-2xx ответа. Стандартный формат — { error: { code, message } };
 * при отсутствии/непарсируемом теле или неполном error ставится code='unknown'.
 */
export function parseApiError(status: number, body: unknown): ApiError {
  if (body !== null && typeof body === 'object') {
    const error = (body as Record<string, unknown>)['error']
    if (error !== null && typeof error === 'object') {
      const { code, message } = error as Record<string, unknown>
      if (typeof code === 'string' && code.length > 0) {
        return new ApiError(
          status,
          code,
          typeof message === 'string' && message.length > 0
            ? message
            : `Request failed with status ${status}`,
        )
      }
    }
  }
  return new ApiError(status, 'unknown', `Request failed with status ${status}`)
}
