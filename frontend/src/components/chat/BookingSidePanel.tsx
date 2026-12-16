import { useState } from 'react'
import { Link } from 'react-router-dom'
import type {
  BookingAction,
  BookingDetails,
  BookingIssueType,
  BookingRole,
  UUID,
} from '../../api/types'
import { formatBookingDates, formatBookingStatus, formatDeposit } from '../../utils/format'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import {
  availableBookingActions,
  bookingActionLabel,
  isDestructiveAction,
} from './actions'
import ReportIssueForm from './ReportIssueForm'
import styles from './BookingSidePanel.module.css'

interface BookingSidePanelProps {
  booking: BookingDetails
  /** Роль текущего пользователя в брони — определяет набор действий. */
  role: BookingRole
  /** Выполнить действие (POST /bookings/{id}/{action}); резолв — детали перезапрошены. */
  onAction: (action: BookingAction) => Promise<unknown>
  /** Создать спор (POST /bookings/{id}/report-issue). */
  onReportIssue: (issue: { issue_type: BookingIssueType; reason: string }) => Promise<unknown>
}

/**
 * Боковая панель сделки в чате: вещь, контрагент, статус, сводка дат и залога,
 * кнопки действий по матрице роль × статус и форма «Открыть спор».
 */
export default function BookingSidePanel({
  booking,
  role,
  onAction,
  onReportIssue,
}: BookingSidePanelProps) {
  const [pendingAction, setPendingAction] = useState<BookingAction | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showReportForm, setShowReportForm] = useState(false)
  const [returnRequestedFor, setReturnRequestedFor] = useState<UUID | null>(null)

  const actions = availableBookingActions(role, booking.status)
  const counterparty = role === 'renter' ? booking.owner : booking.renter
  // initiate-return на бэкенде только уведомляет владельца и оставляет статус rented.
  const returnRequested =
    role === 'renter' && booking.status === 'rented' && returnRequestedFor === booking.id

  async function handleAction(action: BookingAction) {
    setPendingAction(action)
    setActionError(null)
    try {
      await onAction(action)
      if (action === 'initiate-return') {
        setReturnRequestedFor(booking.id)
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Не удалось выполнить действие')
    } finally {
      setPendingAction(null)
    }
  }

  return (
    <aside className={styles.panel} aria-label="Информация о сделке">
      <div className={styles.deal}>
        <Link to={`/items/${booking.item.id}`} className={styles.itemLink}>
          {booking.item.main_photo_url !== null ? (
            <img src={booking.item.main_photo_url} alt="" className={styles.photo} />
          ) : (
            <span className={styles.photoPlaceholder} aria-hidden="true" />
          )}
          <span className={styles.itemInfo}>
            <span className={`h-title ${styles.itemTitle}`}>{booking.item.title}</span>
            <span className={`h-caption ${styles.counterparty}`}>
              {counterparty.name ?? 'Сосед'}
            </span>
          </span>
        </Link>
        <Badge className={styles.status}>{formatBookingStatus(booking.status)}</Badge>
      </div>

      <div className={styles.summary}>
        <p className={`h-label ${styles.dates}`}>
          {booking.start_date !== null && booking.end_date !== null
            ? formatBookingDates(booking.start_date, booking.end_date)
            : 'Даты согласуются в чате'}
        </p>
        <p className={`h-caption ${styles.deposit}`}>
          {booking.deposit_held_amount > 0
            ? formatDeposit(booking.deposit_held_amount)
            : 'Без залога'}
        </p>
      </div>

      {showReportForm ? (
        <ReportIssueForm
          onSubmit={onReportIssue}
          onCancel={() => setShowReportForm(false)}
        />
      ) : returnRequested ? (
        <p role="status" className={`h-body-small ${styles.returnNote}`}>
          Запрос на возврат отправлен владельцу. Статус изменится на «Завершено», когда владелец
          подтвердит получение вещи.
        </p>
      ) : (
        actions.length > 0 && (
          <div className={styles.actions}>
            {actions.map((action) =>
              action === 'report-issue' ? (
                <button
                  key={action}
                  type="button"
                  className={styles.disputeLink}
                  onClick={() => setShowReportForm(true)}
                >
                  Открыть спор
                </button>
              ) : (
                <Button
                  key={action}
                  variant={isDestructiveAction(action) ? 'secondary' : 'primary'}
                  className={styles.actionButton}
                  disabled={pendingAction !== null}
                  onClick={() => void handleAction(action)}
                >
                  {pendingAction === action ? '…' : bookingActionLabel(action)}
                </Button>
              ),
            )}
          </div>
        )
      )}

      {actionError !== null && (
        <p role="alert" className={`h-body-small ${styles.error}`}>
          {actionError}
        </p>
      )}
    </aside>
  )
}
