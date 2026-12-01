"""Use cases for content reports."""

from app.domain.enums import DisputeStatus, ReportTarget
from app.domain.ports.repositories import DisputeRepository


class ReportService:
    def __init__(self, *, disputes: DisputeRepository):
        self.disputes = disputes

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
