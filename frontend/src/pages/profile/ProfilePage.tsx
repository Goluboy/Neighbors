import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { usersApi } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import { UserIcon } from '../../components/icons'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { useMyProfile } from '../../hooks/useMyProfile'
import { pluralizeReviews } from '../../utils/format'
import {
  buildLocationUpdate,
  buildUserUpdate,
  validateLocationForm,
  validateProfileForm,
  type LocationFormErrors,
  type LocationFormValues,
  type ProfileFormErrors,
  type ProfileFormValues,
} from './profileForm'
import styles from './ProfilePage.module.css'

/** Экран «Профиль» (макет 2026-63): просмотр + редактирование (имя, био, локация). */
export default function ProfilePage() {
  const queryClient = useQueryClient()
  const { data: profile, isError: isProfileError, refetch: refetchProfile } = useMyProfile()

  const [isEditing, setIsEditing] = useState(false)
  const [profileValues, setProfileValues] = useState<ProfileFormValues>({ name: '', bio: '' })
  const [profileErrors, setProfileErrors] = useState<ProfileFormErrors>({})
  const [locationValues, setLocationValues] = useState<LocationFormValues>({ addressText: '' })
  const [locationErrors, setLocationErrors] = useState<LocationFormErrors>({})
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null)

  const saveMutation = useMutation({
    mutationFn: async () => {
      const profileUpdate = buildUserUpdate(profileValues)
      const locationUpdate = buildLocationUpdate(locationValues, profile?.location ?? null)
      // Локация отдельным контрактом: PUT /users/me/location.
      await usersApi.updateLocation(locationUpdate)
      return usersApi.updateMe(profileUpdate)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['users', 'me'], updated)
      setIsEditing(false)
    },
    onError: (error) => {
      setApiErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Не удалось сохранить профиль. Попробуйте ещё раз.',
      )
    },
  })

  if (isProfileError) {
    return (
      <main className={styles.page}>
        <div className={styles.error}>
          <p className={styles.errorText}>Не удалось загрузить профиль. Попробуйте ещё раз.</p>
          <button type="button" className={styles.retryButton} onClick={() => refetchProfile()}>
            Повторить
          </button>
        </div>
      </main>
    )
  }

  if (profile === undefined) {
    return (
      <main className={styles.page}>
        <p className={styles.loading} role="status">
          Загрузка…
        </p>
      </main>
    )
  }

  function startEditing() {
    const current = profile
    if (current === undefined) {
      return
    }
    setProfileValues({ name: current.name, bio: current.bio ?? '' })
    setLocationValues({ addressText: current.location?.address_text ?? '' })
    setProfileErrors({})
    setLocationErrors({})
    setApiErrorMessage(null)
    setIsEditing(true)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const nextProfileErrors = validateProfileForm(profileValues)
    const nextLocationErrors = validateLocationForm(locationValues)
    setProfileErrors(nextProfileErrors)
    setLocationErrors(nextLocationErrors)
    if (
      Object.keys(nextProfileErrors).length > 0 ||
      Object.keys(nextLocationErrors).length > 0
    ) {
      return
    }
    setApiErrorMessage(null)
    saveMutation.mutate()
  }

  if (isEditing) {
    return (
      <main className={styles.page}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <h1 className={styles.heading}>Редактирование профиля</h1>

          {/* Фото профиля: file-upload в контракте отсутствует — поле неактивно. */}
          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <p className={`h-label ${styles.sectionLabel}`}>Фото профиля</p>
              <span className={`h-caption ${styles.sectionNote}`}>Скоро</span>
            </div>
            <div className={styles.avatarRow} aria-disabled="true">
              <div className={styles.avatarUpload} aria-disabled="true">
                <UserIcon size={24} />
                <p className={`h-label ${styles.avatarUploadTitle}`}>Изменить фото</p>
                <p className={`h-caption ${styles.avatarUploadNote}`}>
                  Загрузка фото появится позже · JPG или PNG
                </p>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <Input
              label="Имя"
              value={profileValues.name}
              onChange={(event) =>
                setProfileValues((current) => ({ ...current, name: event.target.value }))
              }
              aria-invalid={profileErrors.name !== undefined}
            />
            {profileErrors.name !== undefined && (
              <p className={`h-caption ${styles.errorText}`} role="alert">
                {profileErrors.name}
              </p>
            )}
            <p id="profile-bio-label" className={`h-label ${styles.sectionLabel}`}>
              О себе
            </p>
            <textarea
              className={styles.textarea}
              aria-labelledby="profile-bio-label"
              value={profileValues.bio}
              onChange={(event) =>
                setProfileValues((current) => ({ ...current, bio: event.target.value }))
              }
              rows={3}
            />
          </section>

          <section className={styles.section}>
            <p className={`h-label ${styles.sectionLabel}`}>Локация</p>
            <Input
              label="Адрес"
              value={locationValues.addressText}
              onChange={(event) =>
                setLocationValues((current) => ({ ...current, addressText: event.target.value }))
              }
              placeholder="г. Екатеринбург, ул. Ленина, 1"
              aria-invalid={locationErrors.addressText !== undefined}
            />
            {locationErrors.addressText !== undefined && (
              <p className={`h-caption ${styles.errorText}`} role="alert">
                {locationErrors.addressText}
              </p>
            )}
            <p className={`h-caption ${styles.hint}`}>
              Координаты сохранятся из текущей локации; выбор точки на карте появится позже.
            </p>
          </section>

          {apiErrorMessage !== null && (
            <p className={`h-body-small ${styles.errorText}`} role="alert">
              {apiErrorMessage}
            </p>
          )}

          <div className={styles.formActions}>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Сохранение…' : 'Сохранить'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsEditing(false)}
              disabled={saveMutation.isPending}
            >
              Отмена
            </Button>
          </div>
        </form>
      </main>
    )
  }

  const reviewsWord = pluralizeReviews(profile.reviews_count)
  const ratingText = profile.rating > 0 ? profile.rating.toFixed(1).replace('.', ',') : '—'

  return (
    <main className={styles.page}>
      <div className={styles.head}>
        {profile.avatar_url !== null ? (
          <img src={profile.avatar_url} alt="" className={styles.avatarLarge} />
        ) : (
          <div className={styles.avatarLarge} aria-hidden="true">
            <UserIcon size={40} />
          </div>
        )}
        <div>
          <h1 className={styles.heading}>{profile.name}</h1>
          <p className={`h-body ${styles.subline}`}>
            <span>{profile.phone}</span>
            <span className={styles.dot} aria-hidden="true">
              ·
            </span>
            <span>★ {ratingText}</span>
            <span className={styles.dot} aria-hidden="true">
              ·
            </span>
            <span>
              {profile.reviews_count} {reviewsWord}
            </span>
          </p>
        </div>
        <Button variant="secondary" onClick={startEditing} className={styles.headAction}>
          Редактировать
        </Button>
      </div>

      {profile.bio !== null && profile.bio !== '' && (
        <section className={styles.sectionCard}>
          <p className={`h-label ${styles.sectionLabel}`}>О себе</p>
          <p className={`h-body ${styles.sectionText}`}>{profile.bio}</p>
        </section>
      )}

      <section className={styles.sectionCard}>
        <p className={`h-label ${styles.sectionLabel}`}>Локация</p>
        {profile.location?.address_text ? (
          <p className={`h-body ${styles.sectionText}`}>{profile.location.address_text}</p>
        ) : (
          <p className={`h-body-small ${styles.hint}`}>
            Адрес пока не указан — добавьте его, чтобы соседи видели, где забирать вещи.
          </p>
        )}
      </section>

      <section className={styles.sectionCard}>
        <p className={`h-label ${styles.sectionLabel}`}>Кошелёк</p>
        <p className={`h-body ${styles.sectionText}`}>
          Доступно: {profile.wallet.available} ₽ · в залоге: {profile.wallet.held} ₽
        </p>
      </section>
    </main>
  )
}
