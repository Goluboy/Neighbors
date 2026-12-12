/**
 * Чистая логика боковой панели брони: матрица доступных действий (роль × статус)
 * и их русские подписи.
 *
 * Источник матрицы — контракт (docs/openapi.yaml, summary эндпоинтов действий)
 * и стейт-машина брони (docs/ARCHITECTURE.md, Artifacts/UseCases.md UC-3..UC-5):
 * - pending:        owner → approve, reject; renter → cancel;
 * - approved:       renter → cancel, confirm-receipt, refuse-on-inspection;
 * - rented:         renter → initiate-return; owner → confirm-return, report-issue;
 * - финальные статусы (rejected, returned, disputed, cancelled) — действий нет.
 */
import type { BookingAction, BookingRole, BookingStatus } from '../../api/types'

/** Действие по брони, включая отдельную форму report-issue. */
export type ChatBookingAction = BookingAction | 'report-issue'

/** Матрица доступных действий: (роль, статус) → список действий в порядке показа. */
const ACTION_MATRIX: Record<BookingRole, Partial<Record<BookingStatus, ChatBookingAction[]>>> = {
  renter: {
    pending: ['cancel'],
    approved: ['cancel', 'confirm-receipt', 'refuse-on-inspection'],
    rented: ['initiate-return'],
  },
  owner: {
    pending: ['approve', 'reject'],
    rented: ['confirm-return', 'report-issue'],
  },
}

/** Доступные действия по брони для роли и текущего статуса. */
export function availableBookingActions(
  role: BookingRole,
  status: BookingStatus,
): ChatBookingAction[] {
  return ACTION_MATRIX[role][status] ?? []
}

/** Русская подпись кнопки действия (по макетам чата). */
export function bookingActionLabel(action: ChatBookingAction): string {
  switch (action) {
    case 'approve':
      return 'Одобрить'
    case 'reject':
      return 'Отклонить'
    case 'cancel':
      return 'Отменить заявку'
    case 'confirm-receipt':
      return 'Вещь у меня'
    case 'refuse-on-inspection':
      return 'Отказаться от аренды'
    case 'initiate-return':
      return 'Вернуть вещь'
    case 'confirm-return':
      return 'Вещь получена без повреждений'
    case 'report-issue':
      return 'Сообщить о проблеме'
  }
}

/** Деструктивные действия показываются вторичной (не акцентной) кнопкой. */
export function isDestructiveAction(action: ChatBookingAction): boolean {
  return action === 'cancel' || action === 'reject' || action === 'refuse-on-inspection'
}
