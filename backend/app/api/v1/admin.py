"""Admin/moderation endpoints (UC-9, UC-10). Требует роль moderator."""

from fastapi import APIRouter, Depends

from app.api.deps import get_admin_service, get_report_service, require_moderator
from app.api.schemas import DisputeResolve, ReportOut
from app.domain.enums import DisputeStatus, ReportTarget
from app.domain.identity import CurrentUser
from app.services.admin_service import AdminService
from app.services.report_service import ReportService

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_moderator)])


# --- споры по заказам (UC-9) ---
@router.get("/disputes")
def list_disputes(
    status: str = "pending",
    service: AdminService = Depends(get_admin_service),
):
    return service.list_disputes(status)


@router.get("/disputes/{dispute_id}", openapi_extra={"x-implementation-status": "not_implemented"})
def dispute_context(dispute_id: int):
    """Контекст: переписка чата, история заказа, карточка вещи, заявленная проблема."""
    raise NotImplementedError


@router.post(
    "/disputes/{dispute_id}/resolve",
    openapi_extra={"x-implementation-status": "not_implemented"},
)
def resolve_dispute(
    dispute_id: int, data: DisputeResolve, mod: CurrentUser = Depends(require_moderator)
):
    """refund (разморозка в пользу арендатора) | charge (списание владельцу) | dismiss.
    Опционально ban_user. Из 'disputed' заказ выходит только решением модератора."""
    raise NotImplementedError


# --- жалобы на контент (UC-10) ---
@router.get("/reports", response_model=list[ReportOut])
def list_reports(
    status: DisputeStatus | None = None,
    target_type: ReportTarget | None = None,
    service: ReportService = Depends(get_report_service),
):
    return service.list_for_moderation(status, target_type)


@router.post(
    "/reports/{report_id}/resolve",
    openapi_extra={"x-implementation-status": "not_implemented"},
)
def resolve_report(report_id: int, action: str, comment: str = ""):
    raise NotImplementedError  # hide_item | delete_message | dismiss | ban


# --- пользователи ---
@router.post("/users/{user_id}/ban", openapi_extra={"x-implementation-status": "not_implemented"})
def ban_user(user_id: int, reason: str = ""):
    raise NotImplementedError  # причина видна заблокированному пользователю


@router.post(
    "/users/{user_id}/unban",
    openapi_extra={"x-implementation-status": "not_implemented"},
)
def unban_user(user_id: int):
    raise NotImplementedError


# --- категории (CRUD) ---
@router.post("/categories", openapi_extra={"x-implementation-status": "not_implemented"})
def create_category(name: str, slug: str):
    raise NotImplementedError
