import type { BookingCreate, UUID } from '../../api/types'

export interface BookingDates {
  /** 'YYYY-MM-DD' из input type=date. */
  startDate: string
  endDate: string
}

export type BookingDateErrors = Partial<Record<'startDate' | 'endDate', string>>

/** Валидация дат брони: обе заполнены, возврат не раньше начала. */
export function validateBookingDates({ startDate, endDate }: BookingDates): BookingDateErrors {
  const errors: BookingDateErrors = {}
  if (startDate === '') {
    errors.startDate = 'Выберите дату начала'
  }
  if (endDate === '') {
    errors.endDate = 'Выберите дату возврата'
  }
  if (startDate !== '' && endDate !== '' && endDate < startDate) {
    errors.endDate = 'Дата возврата не может быть раньше даты начала'
  }
  return errors
}

/** Тело POST /bookings: даты → RFC 3339 (начало — полночь, конец — конец дня, UTC). */
export function buildBookingCreate(itemId: UUID, startDate: string, endDate: string): BookingCreate {
  return {
    item_id: itemId,
    start_date: `${startDate}T00:00:00Z`,
    end_date: `${endDate}T23:59:59Z`,
  }
}
