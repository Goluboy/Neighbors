import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { itemsApi } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import { ArrowLeftIcon, BoxIcon } from '../../components/icons'
import BookingRequestForm from '../../components/item/BookingRequestForm'
import OwnerBlock from '../../components/item/OwnerBlock'
import OwnerPanel from '../../components/item/OwnerPanel'
import PhotoGallery from '../../components/item/PhotoGallery'
import { getItemViewMode } from '../../components/item/viewMode'
import EmptyState from '../../components/ui/EmptyState'
import { useAuth } from '../../auth/AuthContext'
import { formatDeposit, formatPrice } from '../../utils/format'
import styles from './ItemDetailPage.module.css'

/** Карточка товара (макеты 2026-14 Renter / 2026-21 Owner). */
export default function ItemDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()

  const itemQuery = useQuery({
    queryKey: ['item', id],
    queryFn: () => itemsApi.get(id),
    retry: (_failureCount, error) => !(error instanceof ApiError) || error.status !== 404,
  })

  if (itemQuery.isLoading) {
    return (
      <main className={styles.page} role="status">
        <p className={styles.loading}>Загрузка…</p>
      </main>
    )
  }

  if (itemQuery.isError) {
    const notFound = itemQuery.error instanceof ApiError && itemQuery.error.status === 404
    return (
      <main className={styles.page}>
        <EmptyState
          icon={<BoxIcon size={40} />}
          title={notFound ? 'Объявление не найдено' : 'Не удалось загрузить объявление'}
          text={notFound ? 'Возможно, вещь уже удалена или скрыта владельцем.' : undefined}
        >
          {!notFound && (
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => void itemQuery.refetch()}
            >
              Повторить
            </button>
          )}
          <Link to="/catalog" className={styles.backLink}>
            <ArrowLeftIcon size={16} />
            Вернуться в каталог
          </Link>
        </EmptyState>
      </main>
    )
  }

  const item = itemQuery.data
  if (item === undefined) {
    return null
  }

  const viewMode = getItemViewMode(item, user?.id ?? null)

  return (
    <main className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Хлебные крошки">
        <Link
          to={viewMode === 'owner' ? '/my-items' : '/catalog'}
          className={styles.breadcrumbRoot}
        >
          <ArrowLeftIcon size={16} />
          {viewMode === 'owner' ? 'Мои вещи' : 'Каталог'}
        </Link>
        <span className={`h-caption ${styles.breadcrumbCategory}`}>/ {item.category.name}</span>
      </nav>

      <div className={styles.overview}>
        <PhotoGallery
          photos={item.photos}
          title={item.title}
          caption={item.photos.length > 0 ? `${item.photos.length} фото` : undefined}
        />

        <div className={styles.details}>
          <div className={styles.titleBlock}>
            <p className={styles.categoryLabel}>{item.category.name.toUpperCase()}</p>
            <h1 className={styles.title}>{item.title}</h1>
          </div>

          <OwnerBlock owner={item.owner} isOwner={viewMode === 'owner'} />

          <section className={styles.about}>
            <h2 className={`h-title ${styles.sectionTitle}`}>О вещи</h2>
            <p className={`h-body-small ${styles.description}`}>{item.description}</p>
          </section>

          <div className={styles.terms}>
            <div className={styles.term}>
              <p className={`h-caption ${styles.termLabel}`}>
                {item.deal_type === 'money' ? 'Цена' : 'Формат'}
              </p>
              <p className={`h-title ${styles.termValueAccent}`}>
                {formatPrice(item.deal_type, item.price_per_day)}
              </p>
            </div>
            <div className={styles.term}>
              <p className={`h-caption ${styles.termLabel}`}>Залог</p>
              <p className={`h-title ${styles.termValue}`}>{formatDeposit(item.deposit_amount)}</p>
            </div>
          </div>

          {viewMode === 'renter' ? (
            <BookingRequestForm itemId={item.id} depositAmount={item.deposit_amount} />
          ) : (
            <OwnerPanel item={item} />
          )}
        </div>
      </div>
    </main>
  )
}
