import { useQuery } from '@tanstack/react-query'
import { usersApi } from '../api/endpoints'

/**
 * Профиль текущего пользователя (GET /users/me), кэш ['users', 'me'] —
 * общий для Navigation (город), CatalogPage (город, empty state) и ProfilePage.
 * Возвращает результат useQuery целиком: вызывающий сам решает,
 * что делать с загрузкой и ошибкой.
 */
export function useMyProfile() {
  return useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => usersApi.me(),
  })
}
