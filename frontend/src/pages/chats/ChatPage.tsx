import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { bookingsApi } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import type { BookingAction, BookingIssueType, BookingRole } from '../../api/types'
import BookingSidePanel from '../../components/chat/BookingSidePanel'
import MessageInput from '../../components/chat/MessageInput'
import MessageList from '../../components/chat/MessageList'
import EmptyState from '../../components/ui/EmptyState'
import { InfoIcon, MessageIcon } from '../../components/icons'
import { useBookingMessages } from '../../hooks/useBookingMessages'
import { useAuth } from '../../auth/AuthContext'
import styles from './ChatPage.module.css'

/** Роль текущего пользователя в брони; null — не участник сделки. */
function getRole(userId: string, renterId: string, ownerId: string): BookingRole | null {
  if (userId === renterId) return 'renter'
  if (userId === ownerId) return 'owner'
  return null
}

/**
 * Чат по бронированию (макеты 2026-35/42/49): лента сообщений с REST-поллингом
 * и боковая панель сделки с действиями по матрице роль × статус.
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

  if (bookingQuery.isLoading) {
    return (
      <main className={styles.page} role="status">
        <p className={styles.loading}>Загрузка…</p>
      </main>
    )
  }

  if (bookingQuery.isError) {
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

  const booking = bookingQuery.data
  if (booking === undefined) {
    return null
  }

  const role = user !== null ? getRole(user.id, booking.renter_id, booking.owner_id) : null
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
          booking={booking}
          role={role}
          onAction={(action) => actionMutation.mutateAsync(action)}
          onReportIssue={(issue) => reportIssueMutation.mutateAsync(issue)}
        />
      </div>
    </main>
  )
}
