"""Use cases for moderator administration."""

from app.core.exceptions import NotFoundError
from app.domain.enums import UserStatus


class AdminService:
    def __init__(self, *, uow, disputes, users):
        self.uow = uow
        self.disputes = disputes
        self.users = users

    def list_disputes(self, status: str):
        return self.disputes.list_by_status(status)

    def unban_user(self, user_id: int):
        user = self.users.get(user_id)
        if user is None:
            raise NotFoundError("Пользователь не найден")
        user.status = UserStatus.active
        self.uow.commit()
        return user
