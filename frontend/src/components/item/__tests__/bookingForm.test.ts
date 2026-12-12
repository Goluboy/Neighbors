import { describe, expect, it } from 'vitest'
import { buildBookingCreate, validateBookingDates } from '../bookingForm'

describe('validateBookingDates', () => {
  it('не находит ошибок при end >= start', () => {
    expect(validateBookingDates({ startDate: '2026-12-04', endDate: '2026-12-06' })).toEqual({})
    expect(validateBookingDates({ startDate: '2026-12-04', endDate: '2026-12-04' })).toEqual({})
  })

  it('требует дату начала', () => {
    expect(validateBookingDates({ startDate: '', endDate: '2026-12-06' }).startDate).toBeTruthy()
  })

  it('требует дату возврата', () => {
    expect(validateBookingDates({ startDate: '2026-12-04', endDate: '' }).endDate).toBeTruthy()
  })

  it('дата возврата не раньше даты начала', () => {
    const errors = validateBookingDates({ startDate: '2026-12-06', endDate: '2026-12-04' })
    expect(errors.endDate).toBeTruthy()
  })
})

describe('buildBookingCreate', () => {
  it('собирает тело запроса брони по контракту', () => {
    expect(buildBookingCreate('item-1', '2026-12-04', '2026-12-06')).toEqual({
      item_id: 'item-1',
      start_date: '2026-12-04T00:00:00Z',
      end_date: '2026-12-06T23:59:59Z',
    })
  })
})
