"""Use cases for content reports."""

from app.core.exceptions import NotFoundError
from app.domain.enums import DisputeKind, DisputeStatus, ReportTarget
from app.domain.ports.repositories import (
    DisputeRepository,
    ItemRepository,
    MessageRepository,
    UserRepository,
)


class ReportService:
    def __init__(
        self,
        *,
        uow,
        disputes: DisputeRepository,
        items: ItemRepository,
        messages: MessageRepository,
        users: UserRepository,
    ):
        self.uow = uow
        self.disputes = disputes
        self.items = items
        self.messages = messages
        self.users = users

    def create_report(
        self,
        reporter_id: int,
        target_type: ReportTarget,
        target_id: int,
        reason: str,
    ):
        repositories = {
            ReportTarget.item: self.items,
            ReportTarget.message: self.messages,
            ReportTarget.user: self.users,
        }
        if repositories[target_type].get(target_id) is None:
            raise NotFoundError("Цель жалобы не найдена")

        target_field = {
            ReportTarget.item: "item_id",
            ReportTarget.message: "message_id",
            ReportTarget.user: "reported_user_id",
        }[target_type]
        report = self.disputes.add(
            {
                "kind": DisputeKind.content.value,
                "reporter_id": reporter_id,
                "reason": reason,
                target_field: target_id,
            }
        )
        self.uow.commit()
        return report

    def list_mine(self, reporter_id: int):
        return self.disputes.list_content(
            reporter_id=reporter_id,
            status=None,
            target_type=None,
        )

    def list_for_moderation(
        self,
        status: DisputeStatus | None,
        target_type: ReportTarget | None,
    ):
        return self.disputes.list_content(
            reporter_id=None,
            status=status.value if status else None,
            target_type=target_type.value if target_type else None,
        )
