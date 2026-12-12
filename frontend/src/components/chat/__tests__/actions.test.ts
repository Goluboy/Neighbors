import { describe, expect, it } from 'vitest'
import type { BookingRole, BookingStatus } from '../../../api/types'
import { availableBookingActions, bookingActionLabel, isDestructiveAction } from '../actions'

const STATUSES: BookingStatus[] = [
  'pending',
  'approved',
  'rejected',
  'rented',
  'returned',
  'disputed',
  'cancelled',
]

describe('availableBookingActions — матрица роль × статус', () => {
  it('арендатор: pending — только отмена заявки', () => {
    expect(availableBookingActions('renter', 'pending')).toEqual(['cancel'])
  })

  it('арендатор: approved — отмена, подтверждение получения, отказ при осмотре', () => {
    expect(availableBookingActions('renter', 'approved')).toEqual([
      'cancel',
      'confirm-receipt',
      'refuse-on-inspection',
    ])
  })

  it('арендатор: rented — только инициировать возврат', () => {
    expect(availableBookingActions('renter', 'rented')).toEqual(['initiate-return'])
  })

  it('арендатор: финальные статусы — действий нет', () => {
    for (const status of ['rejected', 'returned', 'disputed', 'cancelled'] as const) {
      expect(availableBookingActions('renter', status)).toEqual([])
    }
  })

  it('владелец: pending — одобрить или отклонить', () => {
    expect(availableBookingActions('owner', 'pending')).toEqual(['approve', 'reject'])
  })

  it('владелец: rented — подтвердить возврат без повреждений или открыть спор', () => {
    expect(availableBookingActions('owner', 'rented')).toEqual([
      'confirm-return',
      'report-issue',
    ])
  })

  it('владелец: все остальные статусы — действий нет', () => {
    for (const status of ['approved', 'rejected', 'returned', 'disputed', 'cancelled'] as const) {
      expect(availableBookingActions('owner', status)).toEqual([])
    }
  })

  it('покрывает все комбинации роль × статус без выбросов', () => {
    for (const role of ['renter', 'owner'] as BookingRole[]) {
      for (const status of STATUSES) {
        const actions = availableBookingActions(role, status)
        expect(Array.isArray(actions)).toBe(true)
        // Один и тот же экшен не дублируется.
        expect(new Set(actions).size).toBe(actions.length)
      }
    }
  })
})

describe('bookingActionLabel', () => {
  it('русские подписи кнопок по макетам', () => {
    expect(bookingActionLabel('approve')).toBe('Одобрить')
    expect(bookingActionLabel('reject')).toBe('Отклонить')
    expect(bookingActionLabel('cancel')).toBe('Отменить заявку')
    expect(bookingActionLabel('confirm-receipt')).toBe('Вещь у меня')
    expect(bookingActionLabel('refuse-on-inspection')).toBe('Отказаться от аренды')
    expect(bookingActionLabel('initiate-return')).toBe('Вернуть вещь')
    expect(bookingActionLabel('confirm-return')).toBe('Вещь получена без повреждений')
    expect(bookingActionLabel('report-issue')).toBe('Сообщить о проблеме')
  })
})

describe('isDestructiveAction', () => {
  it('отмена/отклонение/отказ — деструктивные, остальные — нет', () => {
    expect(isDestructiveAction('cancel')).toBe(true)
    expect(isDestructiveAction('reject')).toBe(true)
    expect(isDestructiveAction('refuse-on-inspection')).toBe(true)
    expect(isDestructiveAction('approve')).toBe(false)
    expect(isDestructiveAction('confirm-receipt')).toBe(false)
    expect(isDestructiveAction('confirm-return')).toBe(false)
    expect(isDestructiveAction('initiate-return')).toBe(false)
    expect(isDestructiveAction('report-issue')).toBe(false)
  })
})
