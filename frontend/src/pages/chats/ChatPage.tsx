import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { bookingsApi, itemsApi, usersApi } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import type {
  BookingAction,
  BookingDetails,
  BookingIssueType,
  BookingRole,
  UUID,
} from '../../api/types'
import BookingSidePanel from '../../components/chat/BookingSidePanel'
import MessageInput from '../../components/chat/MessageInput'
import MessageList from '../../components/chat/MessageList'
import EmptyState from '../../components/ui/EmptyState'
import { InfoIcon, MessageIcon } from '../../components/icons'
import { useBookingMessages } from '../../hooks/useBookingMessages'
import { useAuth } from '../../auth/AuthContext'
import styles from './ChatPage.module.css'

/** Роль текущего пользователя в брони; null — не участник сделки. */
function getRole(userId: UUID, renterId: UUID, ownerId: UUID | undefined): BookingRole | null {
  if (ownerId === undefined) return null
  if (userId === renterId) return 'renter'
  if (userId === ownerId) return 'owner'
  return null
}

/**
 * Чат по бронированию (макеты 2026-35/42/49): лента сообщений с REST-поллингом
 * и боковая панель сделки. Бэкенд отдаёт короткую BookingOut, поэтому вещь и
 * участников фронтенд догружает отдельными запросами.
 */
export default function ChatPage() {
  const { bookingId = '' } = useParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const bookingQuery = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => bookingsApi.get(bookingId),
    retry: (_failureCount, error) => !(error instanceof ApiError) || error.status !== 404,
  })
  const booking = bookingQuery.data

  const itemQuery = useQuery({
    queryKey: ['item', booking?.item_id],
    queryFn: () => itemsApi.get(booking!.item_id),
    enabled: booking !== undefined,
  })
  const item = itemQuery.data

  const renterQuery = useQuery({
    queryKey: ['user-public', booking?.renter_id],
    queryFn: () => usersApi.getPublic(booking!.renter_id),
    enabled: booking !== undefined,
  })
  const ownerId = item?.owner.id
  const ownerQuery = useQuery({
    queryKey: ['user-public', ownerId],
    queryFn: () => usersApi.getPublic(ownerId!),
    enabled: ownerId !== undefined,
  })

  const {
    messages,
    isLoading: messagesLoading,
    hasMoreHistory,
    isLoadingMore,
    fetchNextHistory,
    sendMessage,
  } = useBookingMessages(bookingId)

  const actionMutation = useMutation({
    mutationFn: (action: BookingAction) => bookingsApi.action(bookingId, action),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['booking', bookingId] }),
  })
  const reportIssueMutation = useMutation({
    mutationFn: (issue: { issue_type: BookingIssueType; reason: string }) =>
      bookingsApi.reportIssue(bookingId, issue),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['booking', bookingId] }),
  })

  const scrollRef = useRef<HTMLDivElement>(null)
  const lastCountRef = useRef(0)
  useEffect(() => {
    const container = scrollRef.current
    if (container === null || messages.length === lastCountRef.current) {
      return
    }
    container.scrollTop = container.scrollHeight
    lastCountRef.current = messages.length
  }, [messages.length])

  const isLoading =
    bookingQuery.isLoading ||
    (booking !== undefined && itemQuery.isLoading) ||
    (booking !== undefined && renterQuery.isLoading) ||
    (ownerId !== undefined && ownerQuery.isLoading)
  const isError =
    bookingQuery.isError || itemQuery.isError || renterQuery.isError || ownerQuery.isError

  if (isLoading) {
    return (
      <main className={styles.page} role="status">
        <p className={styles.loading}>Загрузка…</p>
      </main>
    )
  }

  if (
    isError ||
    booking === undefined ||
    item === undefined ||
    renterQuery.data === undefined ||
    ownerQuery.data === undefined
  ) {
    const notFound = bookingQuery.error instanceof ApiError && bookingQuery.error.status === 404
    return (
      <main className={styles.page}>
        <EmptyState
          icon={<MessageIcon size={40} />}
          title={notFound ? 'Сделка не найдена' : 'Не удалось загрузить сделку'}
          text={
            notFound
              ? 'Возможно, бронь удалена или вы не являетесь её участником.'
              : undefined
          }
        >
          {!notFound && (
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => void bookingQuery.refetch()}
            >
              Повторить
            </button>
          )}
          <Link to="/chats" className={styles.backLink}>
            Ко всем диалогам
          </Link>
        </EmptyState>
      </main>
    )
  }

  const role = user !== null ? getRole(user.id, booking.renter_id, item.owner.id) : null
  if (role === null) {
    return (
      <main className={styles.page}>
        <EmptyState icon={<InfoIcon size={40} />} title="Нет доступа к этой сделке">
          <Link to="/chats" className={styles.backLink}>
            Ко всем диалогам
          </Link>
        </EmptyState>
      </main>
    )
  }

  const bookingDetails: BookingDetails = {
    ...booking,
    item,
    renter: renterQuery.data,
    owner: ownerQuery.data,
  }

  return (
    <main className={styles.page}>
      <div className={styles.chatLayout}>
        <section className={styles.conversation} aria-label="Чат сделки">
          <div className={styles.safety} role="note">
            <InfoIcon size={24} className={styles.safetyIcon} />
            <div className={styles.safetyText}>
              <p className={`h-label ${styles.safetyTitle}`}>
                Не переходите в другие мессенджеры
              </p>
              <p className={`h-caption ${styles.safetyBody}`}>
                Для вашей безопасности переписка и оплата — здесь.
              </p>
            </div>
          </div>

          <div className={styles.messages} ref={scrollRef}>
            {messagesLoading ? (
              <p className={`h-body-small ${styles.messagesLoading}`} role="status">
                Загрузка сообщений…
              </p>
            ) : (
              <MessageList
                messages={messages}
                currentUserId={user?.id ?? ''}
                hasMore={hasMoreHistory}
                isLoadingMore={isLoadingMore}
                onLoadMore={fetchNextHistory}
              />
            )}
          </div>

          <MessageInput onSend={sendMessage} />
        </section>

        <BookingSidePanel
          booking={bookingDetails}
          role={role}
          onAction={(action) => actionMutation.mutateAsync(action)}
          onReportIssue={(issue) => reportIssueMutation.mutateAsync(issue)}
        />
      </div>
    </main>
  )
}
