"""Use cases for moderator administration."""

from app.core.exceptions import NotFoundError, PermissionDeniedError
from app.domain.enums import UserRole, UserStatus


class AdminService:
    def __init__(self, *, uow, disputes, users):
        self.uow = uow
        self.disputes = disputes
        self.users = users

    def list_disputes(self, status: str):
        return self.disputes.list_by_status(status)

    def get_dispute_context(self, dispute_id: int):
        context = self.disputes.get_context(dispute_id)
        if context is None:
            raise NotFoundError("Спор не найден")
        return context

    def ban_user(self, user_id: int, moderator_id: int, reason: str):
        user = self.users.get(user_id)
        if user is None:
            raise NotFoundError("Пользователь не найден")
        if user.id == moderator_id or user.role == UserRole.moderator:
            raise PermissionDeniedError("Нельзя заблокировать этот аккаунт")
        user.status = UserStatus.blocked
        user.ban_reason = reason or None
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
