/**
 * Нормализация ответа списочного эндпоинта: бэкенд может отвечать массивом
 * (текущая реализация) или { items, next_cursor } (контракт docs/openapi.yaml).
 */
export function extractListItems<T>(response: unknown): T[] {
  if (Array.isArray(response)) {
    return response as T[]
  }
  const maybe = response as { items?: T[] } | null
  return maybe?.items ?? []
}
