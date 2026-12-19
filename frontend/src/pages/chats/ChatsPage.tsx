import { useQueries, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import type { Booking } from '../../api/types'
import { bookingsApi, itemsApi, usersApi } from '../../api/endpoints'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import { MessageIcon } from '../../components/icons'
import { useAuth } from '../../auth/AuthContext'
import { formatBookingDates, formatBookingStatus } from '../../utils/format'
import { extractListItems } from '../../utils/listResponse'
import styles from './ChatsPage.module.css'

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
    ...extractListItems<Booking>(renterQuery.data),
    ...extractListItems<Booking>(ownerQuery.data),
  ].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))

  const itemQueries = useQueries({
    queries: bookings.map((booking) => ({
      queryKey: ['item', booking.item_id],
      queryFn: () => itemsApi.get(booking.item_id),
    })),
  })
  const counterpartyIds = bookings.map((booking, index) => {
    if (user === null) {
      return undefined
    }
    const item = itemQueries[index]?.data
    return booking.renter_id === user.id ? item?.owner.id : booking.renter_id
  })
  const userQueries = useQueries({
    queries: counterpartyIds.map((id) => ({
      queryKey: ['user-public', id],
      queryFn: () => usersApi.getPublic(id!),
      enabled: id !== undefined,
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
        <div className={styles.error}>
          <p className={styles.errorText}>Не удалось загрузить диалоги. Попробуйте ещё раз.</p>
          <button
            type="button"
            className={styles.retryButton}
            onClick={() => {
              void renterQuery.refetch()
              void ownerQuery.refetch()
            }}
          >
            Повторить
          </button>
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<MessageIcon size={40} />}
          title="Диалогов пока нет"
          text="Диалог появляется после того, как вы запросите вещь в аренду или кто-то запросит вашу."
        >
          <Link to="/catalog" className={styles.catalogLink}>
            В каталог
          </Link>
        </EmptyState>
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
