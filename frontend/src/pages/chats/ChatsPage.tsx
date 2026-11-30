import { useQueries, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import type { Booking } from '../../api/types'
import { bookingsApi, itemsApi, usersApi } from '../../api/endpoints'
import Badge from '../../components/ui/Badge'
import { MessageIcon } from '../../components/icons'
import { useAuth } from '../../auth/AuthContext'
import { formatBookingDates, formatBookingStatus } from '../../utils/format'
import styles from './ChatsPage.module.css'

/**
 * Бэкенд может отвечать массивом (текущая реализация) или { items, next_cursor }
 * (контракт docs/openapi.yaml) — нормализуем оба варианта.
 */
function extractBookings(response: unknown): Booking[] {
  if (Array.isArray(response)) {
    return response as Booking[]
  }
  const maybe = response as { items?: Booking[] } | null
  return maybe?.items ?? []
}

/**
 * Список чатов = список бронирований (GET /bookings/me в обеих ролях,
 * отдельного /chats в контракте нет).
 */
export default function ChatsPage() {
  const { user } = useAuth()

  const renterQuery = useQuery({
    queryKey: ['bookings', 'renter'],
    queryFn: () => bookingsApi.mine({ as_role: 'renter' }),
  })
  const ownerQuery = useQuery({
    queryKey: ['bookings', 'owner'],
    queryFn: () => bookingsApi.mine({ as_role: 'owner' }),
  })

  const bookings: Booking[] = [
    ...extractBookings(renterQuery.data),
    ...extractBookings(ownerQuery.data),
  ].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))

  const itemQueries = useQueries({
    queries: bookings.map((booking) => ({
      queryKey: ['item', booking.item_id],
      queryFn: () => itemsApi.get(booking.item_id),
    })),
  })
  const counterpartyIds = bookings.map((booking) =>
    booking.renter_id === user?.id ? booking.owner_id : booking.renter_id,
  )
  const userQueries = useQueries({
    queries: counterpartyIds.map((id) => ({
      queryKey: ['user-public', id],
      queryFn: () => usersApi.getPublic(id),
    })),
  })

  const isLoading = renterQuery.isLoading || ownerQuery.isLoading
  const isError = renterQuery.isError || ownerQuery.isError

  return (
    <main className={styles.page}>
      <h1 className={styles.heading}>Сообщения</h1>

      {isLoading ? (
        <p className={styles.loading} role="status">
          Загрузка…
        </p>
      ) : isError ? (
        <p className={styles.loading} role="alert">
          Не удалось загрузить диалоги. Попробуйте ещё раз позже.
        </p>
      ) : bookings.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyCircle} aria-hidden="true">
            <MessageIcon size={40} />
          </div>
          <p className={styles.emptyTitle}>Диалогов пока нет</p>
          <p className={`h-body ${styles.emptyText}`}>
            Диалог появляется после того, как вы запросите вещь в аренду
            или кто-то запросит вашу.
          </p>
          <Link to="/catalog" className={styles.catalogLink}>
            В каталог
          </Link>
        </div>
      ) : (
        <ul className={styles.list}>
          {bookings.map((booking, index) => {
            const item = itemQueries[index]?.data
            const counterparty = userQueries[index]?.data
            return (
              <li key={booking.id}>
                <Link to={`/chats/${booking.id}`} className={styles.dialog}>
                  {item?.main_photo_url ? (
                    <img src={item.main_photo_url} alt="" className={styles.photo} />
                  ) : (
                    <span className={styles.photoPlaceholder} aria-hidden="true" />
                  )}
                  <span className={styles.details}>
                    <span className={`h-label ${styles.counterparty}`}>
                      {counterparty?.name ?? '…'}
                    </span>
                    <span className={`h-caption ${styles.itemTitle}`}>
                      {item?.title ?? '…'}
                    </span>
                    <span className={`h-caption ${styles.meta}`}>
                      {booking.start_date !== null && booking.end_date !== null
                        ? formatBookingDates(booking.start_date, booking.end_date)
                        : 'Даты согласуются'}
                    </span>
                  </span>
                  <Badge className={styles.status}>{formatBookingStatus(booking.status)}</Badge>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
