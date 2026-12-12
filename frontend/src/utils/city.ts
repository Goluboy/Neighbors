/**
 * Город для Location selector (Navigation) и CatalogPage — из профиля
 * (GET /users/me → UserProfile.location.address_text).
 *
 * В контракте у профиля нет отдельного поля city, поэтому город выводится
 * эвристикой из адреса: первая часть до запятой без префикса «г.».
 * Если адреса нет — заглушка (как раньше была константа «Екатеринбург»).
 */
import type { UserProfile } from '../api/types'

export const DEFAULT_CITY = 'Екатеринбург'

export function cityFromAddress(addressText: string | undefined): string {
  if (addressText === undefined) {
    return DEFAULT_CITY
  }
  const firstPart = addressText.split(',')[0]?.trim() ?? ''
  if (firstPart === '') {
    return DEFAULT_CITY
  }
  return firstPart.replace(/^г\.\s*/i, '')
}

export function cityFromProfile(profile: Pick<UserProfile, 'location'> | null): string {
  return cityFromAddress(profile?.location?.address_text)
}
