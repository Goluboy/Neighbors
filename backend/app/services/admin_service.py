"""Use cases for moderator administration."""

from datetime import datetime, timezone
from decimal import Decimal

from app.core.exceptions import ConflictError, NotFoundError, PermissionDeniedError
from app.domain.booking_state_machine import assert_transition
from app.domain.enums import (
    BookingStatus,
    DisputeKind,
    DisputeStatus,
    ItemStatus,
    NotificationType,
    TransactionType,
    UserRole,
    UserStatus,
)


class AdminService:
    def __init__(
        self,
        *,
        uow,
        disputes,
        users,
        bookings,
        items,
        messages,
        wallets,
        transactions,
        notifications,
    ):
        self.uow = uow
        self.disputes = disputes
        self.users = users
        self.bookings = bookings
        self.items = items
        self.messages = messages
        self.wallets = wallets
        self.transactions = transactions
        self.notifications = notifications

    def list_disputes(self, status: str):
        return self.disputes.list_by_status(status)

    def get_dispute_context(self, dispute_id: int):
        context = self.disputes.get_context(dispute_id)
        if context is None:
            raise NotFoundError("Спор не найден")
        return context

    def resolve_dispute(
        self,
        dispute_id: int,
        moderator_id: int,
        action: str,
        comment: str,
        ban_user: bool,
    ):
        dispute = self.disputes.get(dispute_id)
        if dispute is None or dispute.kind != DisputeKind.booking.value:
            raise NotFoundError("Спор не найден")
        if dispute.status != DisputeStatus.pending.value:
            raise ConflictError("Спор уже рассмотрен")
        booking = self.bookings.get(dispute.booking_id)
        if booking is None:
            raise NotFoundError("Бронь не найдена")

        if ban_user and dispute.reported_user_id is not None:
            self._apply_ban(dispute.reported_user_id, moderator_id, comment)

        if action == "refund":
            assert_transition(booking.status, BookingStatus.returned)
            booking.status = BookingStatus.returned
            self._release_deposit(booking)
            dispute.status = DisputeStatus.resolved.value
        elif action == "charge":
            assert_transition(booking.status, BookingStatus.cancelled)
            booking.status = BookingStatus.cancelled
            self._charge_deposit(booking)
            dispute.status = DisputeStatus.resolved.value
        else:
            assert_transition(booking.status, BookingStatus.cancelled)
            booking.status = BookingStatus.cancelled
            self._release_deposit(booking)
            dispute.status = DisputeStatus.dismissed.value

        self._free_item(booking)
        self._record_resolution(dispute, moderator_id, comment)
        verdict = f"Спор по «{booking.item.title}»: {comment}"
        self._notify(booking.renter_id, verdict)
        self._notify(booking.item.owner_id, verdict)
        self.uow.commit()
        return dispute

    def resolve_report(
        self,
        report_id: int,
        moderator_id: int,
        action: str,
        comment: str,
        ban_user: bool,
    ):
        report = self.disputes.get(report_id)
        if report is None or report.kind != DisputeKind.content.value:
            raise NotFoundError("Жалоба не найдена")
        if report.status != DisputeStatus.pending.value:
            raise ConflictError("Жалоба уже рассмотрена")

        target_type = report.target_type
        if action == "hide_item" and target_type != "item":
            raise ConflictError("Действие не подходит к цели жалобы")
        if action == "delete_message" and target_type != "message":
            raise ConflictError("Действие не подходит к цели жалобы")

        if target_type == "item":
            target = self.items.get(report.item_id)
            author_id = target.owner_id if target is not None else None
        elif target_type == "message":
            target = self.messages.get(report.message_id)
            author_id = target.sender_id if target is not None else None
        else:
            target = self.users.get(report.reported_user_id)
            author_id = target.id if target is not None else None
        if target is None:
            raise NotFoundError("Цель жалобы не найдена")

        if ban_user:
            if author_id is None:
                raise NotFoundError("Цель жалобы не найдена")
            self._apply_ban(author_id, moderator_id, comment)

        if action == "hide_item":
            target.status = ItemStatus.hidden
        elif action == "delete_message":
            self.messages.delete(target)

        report.status = (
            DisputeStatus.dismissed.value if action == "dismiss" else DisputeStatus.resolved.value
        )
        self._record_resolution(report, moderator_id, comment)
        self._notify(report.reporter_id, "Ваша жалоба рассмотрена")
        self.uow.commit()
        return report

    def ban_user(self, user_id: int, moderator_id: int, reason: str):
        user = self._apply_ban(user_id, moderator_id, reason)
        self.uow.commit()
        return user

    def unban_user(self, user_id: int):
        user = self.users.get(user_id)
        if user is None:
            raise NotFoundError("Пользователь не найден")
        user.status = UserStatus.active
        user.ban_reason = None
        self.uow.commit()
        return user

    def _apply_ban(self, user_id: int, moderator_id: int, reason: str):
        user = self.users.get(user_id)
        if user is None:
            raise NotFoundError("Пользователь не найден")
        if user.id == moderator_id or user.role == UserRole.moderator:
            raise PermissionDeniedError("Нельзя заблокировать этот аккаунт")
        user.status = UserStatus.blocked
        user.ban_reason = reason or None
        return user

    def _release_deposit(self, booking) -> None:
        amount = Decimal(str(booking.deposit_held_amount or 0))
        if amount <= 0:
            return
        wallet = self.wallets.get_for_update(booking.renter_id)
        assert wallet is not None
        wallet.held_balance -= amount
        wallet.total_balance += amount
        self.transactions.add(
            dict(
                user_id=booking.renter_id,
                booking_id=booking.id,
                type=TransactionType.release,
                amount=amount,
            )
        )

    def _charge_deposit(self, booking) -> None:
        amount = Decimal(str(booking.deposit_held_amount or 0))
        if amount <= 0:
            return
        renter_wallet = self.wallets.get_for_update(booking.renter_id)
        assert renter_wallet is not None
        renter_wallet.held_balance -= amount
        owner_id = booking.item.owner_id
        owner_wallet = self.wallets.get_for_update(owner_id)
        if owner_wallet is None:
            owner_wallet = self.wallets.add(dict(user_id=owner_id, total_balance=0, held_balance=0))
        owner_wallet.total_balance += amount
        self.transactions.add(
            dict(
                user_id=booking.renter_id,
                booking_id=booking.id,
                type=TransactionType.charge,
                amount=amount,
            )
        )
        self.transactions.add(
            dict(
                user_id=owner_id,
                booking_id=booking.id,
                type=TransactionType.deposit,
                amount=amount,
            )
        )

    def _free_item(self, booking) -> None:
        if booking.item.status in (ItemStatus.booked, ItemStatus.rented):
            booking.item.status = ItemStatus.available

    def _record_resolution(self, dispute, moderator_id: int, comment: str) -> None:
        dispute.resolution = comment
        dispute.moderator_id = moderator_id
        dispute.resolved_at = datetime.now(timezone.utc)

    def _notify(self, user_id: int, message: str) -> None:
        self.notifications.add(
            dict(user_id=user_id, type=NotificationType.dispute_update, message=message)
        )
