import type { TokenResponse, UserPublic } from '../api/types'
import { ApiError } from '../api/errors'

/**
 * Временная dev-заглушка авторизации: позволяет тестировать фронт без бэкенда.
 * Включается переменной окружения VITE_MOCK_AUTH=1 (npm run dev).
 * Отправка SMS-кода не выполняется, login() не обращается к /auth/phone/verify;
 * код всегда 1234. Сеть при этом недоступна и для остальных эндпоинтов —
 * страницы с данными покажут error-стейт с кнопкой «Повторить».
 */

export const MOCK_CODE = '1234'
export const MOCK_PHONE = '+79000000000'
export const MOCK_ACCESS_TOKEN = 'mock-access-token'

export const MOCK_USER: UserPublic = {
  id: '00000000-0000-4000-8000-000000000000',
  name: 'Тестовый сосед',
  avatar_url: null,
  rating: 0,
  reviews_count: 0,
  distance_m: null,
}

export function isMockAuth(): boolean {
  return import.meta.env.VITE_MOCK_AUTH === '1'
}

export function mockLogin(phone: string, code: string): TokenResponse {
  if (code !== MOCK_CODE) {
    throw new ApiError(400, 'invalid_code', `Неверный код. Без бэкенда работает только код ${MOCK_CODE}.`)
  }
  void phone
  return {
    access_token: MOCK_ACCESS_TOKEN,
    refresh_token: MOCK_ACCESS_TOKEN,
    expires_in: 24 * 60 * 60,
    is_new_user: false,
    user: MOCK_USER,
  }
}
