/**
 * Чистая логика формы профиля: валидация и сборка тел PATCH /users/me
 * и PUT /users/me/location по схемам бэкенда.
 * Аватар (avatar_url) не редактируется — file-upload в контракте отсутствует.
 */
import type { LocationUpdate, UserProfile, UserUpdate } from '../../api/types'

export interface ProfileFormValues {
  name: string
  bio: string
}

export interface ProfileFormErrors {
  name?: string
}

export interface LocationFormValues {
  addressText: string
}

export interface LocationFormErrors {
  addressText?: string
}

export function validateProfileForm(values: ProfileFormValues): ProfileFormErrors {
  const errors: ProfileFormErrors = {}
  if (values.name.trim() === '') {
    errors.name = 'Укажите имя'
  }
  return errors
}

export function validateLocationForm(values: LocationFormValues): LocationFormErrors {
  const errors: LocationFormErrors = {}
  if (values.addressText.trim() === '') {
    errors.addressText = 'Укажите адрес'
  }
  return errors
}

/** Тело PATCH /users/me (UserUpdate): name, bio; avatar_url не трогаем. */
export function buildUserUpdate(values: ProfileFormValues): UserUpdate {
  return { name: values.name.trim(), bio: values.bio }
}

/**
 * Центр Екатеринбурга — дефолтные координаты, когда у профиля ещё нет локации:
 * в контракте LocationUpdate требует lat/lon, а карта выбора точки появится позже.
 */
export const DEFAULT_LOCATION: { lat: number; lon: number } = { lat: 56.8389, lon: 60.6057 }

/**
 * Тело PUT /users/me/location: адрес из формы, координаты — из текущей локации
 * профиля, а при её отсутствии — дефолт (центр Екатеринбурга).
 */
export function buildLocationUpdate(
  values: LocationFormValues,
  current: Pick<UserProfile, 'latitude' | 'longitude'> | null,
): LocationUpdate {
  return {
    lat: current?.latitude ?? DEFAULT_LOCATION.lat,
    lon: current?.longitude ?? DEFAULT_LOCATION.lon,
    address_text: values.addressText.trim(),
  }
}
