import { useQuery } from '@tanstack/react-query'
import { usersApi } from '../api/endpoints'
import type { UserProfile } from '../api/types'

/**
 * Профиль текущего пользователя (GET /users/me), кэш ['users', 'me'] —
 * общий для Navigation (город), CatalogPage (город, empty state) и ProfilePage.
 */
export function useMyProfile(): UserProfile | undefined {
  const { data } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => usersApi.me(),
  })
  return data
}
