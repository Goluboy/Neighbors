"""Use cases for in-app notifications."""

from app.domain.enums import NotificationType

DEFAULT_NOTIFICATION_TYPES = {type_.value: True for type_ in NotificationType}


class NotificationService:
    def __init__(self, *, uow, notifications, settings):
        self.uow = uow
        self.notifications = notifications
        self.settings = settings

    def list_notifications(self, user_id: int, cursor: str | None, limit: int):
        return self.notifications.list_by_user(user_id, cursor, limit)

    def mark_read(self, user_id: int, ids: list[int] | None, all_: bool) -> int:
        count = self.notifications.mark_read(user_id, ids, all_)
        self.uow.commit()
        return count

    def get_settings(self, user_id: int):
        stored = self.settings.get_by_user(user_id)
        if stored is None:
            return self._defaults()
        return self._present(stored)

    def update_settings(self, user_id: int, data: dict):
        types = DEFAULT_NOTIFICATION_TYPES | data["types"]
        stored = self.settings.get_by_user(user_id)
        if stored is None:
            stored = self.settings.add(
                dict(
                    user_id=user_id,
                    email_enabled=data["email_enabled"],
                    push_enabled=data["push_enabled"],
                    types=types,
                )
            )
        else:
            stored.email_enabled = data["email_enabled"]
            stored.push_enabled = data["push_enabled"]
            stored.types = types
        self.uow.commit()
        return self._present(stored)

    @staticmethod
    def _defaults() -> dict:
        return {
            "email_enabled": True,
            "push_enabled": True,
            "types": dict(DEFAULT_NOTIFICATION_TYPES),
        }

    @staticmethod
    def _present(row) -> dict:
        return {
            "email_enabled": row.email_enabled,
            "push_enabled": row.push_enabled,
            "types": DEFAULT_NOTIFICATION_TYPES | (row.types or {}),
        }
