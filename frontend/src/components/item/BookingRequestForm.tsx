import { useState, type FormEvent } from 'react'
import { bookingsApi } from '../../api/endpoints'
import { ApiError } from '../../api/errors'
import type { UUID } from '../../api/types'
import Button from '../ui/Button'
import { InfoIcon } from '../icons'
import { buildBookingCreate, validateBookingDates } from './bookingForm'
import styles from './BookingRequestForm.module.css'

interface BookingRequestFormProps {
  itemId: UUID
  depositAmount: number
}

/** Форма запроса брони (макет 2026-14): даты начала/возврата + «Запросить в аренду». */
export default function BookingRequestForm({ itemId, depositAmount }: BookingRequestFormProps) {
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [errors, setErrors] = useState<{ startDate?: string; endDate?: string }>({})
  const [submitting, setSubmitting] = useState(false)
  const [apiMessage, setApiMessage] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const nextErrors = validateBookingDates({ startDate, endDate })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }
    setSubmitting(true)
    setApiMessage(null)
    try {
      await bookingsApi.create(buildBookingCreate(itemId, startDate, endDate))
      setSuccess(true)
      setStartDate('')
      setEndDate('')
    } catch (error) {
      setSuccess(false)
      setApiMessage(
        error instanceof ApiError ? error.message : 'Не удалось отправить запрос. Попробуйте ещё раз.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={`h-title ${styles.heading}`}>Ваши даты</p>
      <div className={styles.dateFields}>
        <div className={styles.dateField}>
          <label className={`h-caption ${styles.dateLabel}`} htmlFor="booking-start">
            Дата начала
          </label>
          <input
            id="booking-start"
            type="date"
            className={styles.dateInput}
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
          {errors.startDate !== undefined && (
            <p className={`h-caption ${styles.errorText}`} role="alert">
              {errors.startDate}
            </p>
          )}
        </div>
        <div className={styles.dateField}>
          <label className={`h-caption ${styles.dateLabel}`} htmlFor="booking-end">
            Дата возврата
          </label>
          <input
            id="booking-end"
            type="date"
            className={styles.dateInput}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
          {errors.endDate !== undefined && (
            <p className={`h-caption ${styles.errorText}`} role="alert">
              {errors.endDate}
            </p>
          )}
        </div>
      </div>
      {depositAmount > 0 && (
        <p className={styles.depositNote}>
          <InfoIcon size={14} /> Залог {depositAmount} ₽ вернётся вместе с вещью.
        </p>
      )}
      {success && (
        <p className={`h-body-small ${styles.successText}`} role="status">
          Запрос отправлен — владелец увидит его в «Моих вещах».
        </p>
      )}
      {apiMessage !== null && (
        <p className={`h-body-small ${styles.errorText}`} role="alert">
          {apiMessage}
        </p>
      )}
      <Button type="submit" className={styles.submit} disabled={submitting}>
        {submitting ? 'Отправляем…' : 'Запросить в аренду'}
      </Button>
    </form>
  )
}
