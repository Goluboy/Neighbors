"""Admin/moderation endpoints (UC-9, UC-10). Требует роль moderator."""

from fastapi import APIRouter, Depends

from app.api.deps import (
    get_admin_service,
    get_category_service,
    get_report_service,
    require_moderator,
)
from app.api.schemas import (
    AdminCategoryOut,
    CategoryCreate,
    DisputeContextOut,
    DisputeOut,
    DisputeResolve,
    ReportOut,
    ReportResolve,
)
from app.domain.enums import DisputeStatus, ReportTarget
from app.domain.identity import CurrentUser
from app.services.admin_service import AdminService
from app.services.category_service import CategoryService
from app.services.report_service import ReportService

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_moderator)])


# --- споры по заказам (UC-9) ---
@router.get("/disputes")
def list_disputes(
    status: str = "pending",
    service: AdminService = Depends(get_admin_service),
):
    return service.list_disputes(status)


@router.get("/disputes/{dispute_id}", response_model=DisputeContextOut)
def dispute_context(dispute_id: int, service: AdminService = Depends(get_admin_service)):
    """Контекст: переписка чата, история заказа, карточка вещи, заявленная проблема."""
    dispute, booking, messages = service.get_dispute_context(dispute_id)
    return {
        "id": dispute.id,
        "booking_id": dispute.booking_id,
        "status": dispute.status,
        "reason": dispute.reason,
        "resolution": dispute.resolution,
        "created_at": dispute.created_at,
        "booking": {
            "id": booking.id,
            "item_id": booking.item_id,
            "renter_id": booking.renter_id,
            "owner_id": booking.item.owner_id,
            "status": booking.status.value,
            "deposit_held_amount": booking.deposit_held_amount,
            "start_date": booking.start_date,
            "end_date": booking.end_date,
            "created_at": booking.created_at,
            "item": booking.item,
            "renter": booking.renter,
            "owner": booking.item.owner,
        },
        "chat_messages": messages,
    }


@router.post("/disputes/{dispute_id}/resolve", response_model=DisputeOut)
def resolve_dispute(
    dispute_id: int,
    data: DisputeResolve,
    mod: CurrentUser = Depends(require_moderator),
    service: AdminService = Depends(get_admin_service),
):
    """refund (разморозка в пользу арендатора) | charge (списание владельцу) | dismiss.
    Опционально ban_user. Из 'disputed' заказ выходит только решением модератора."""
    return service.resolve_dispute(dispute_id, mod.id, data.action, data.comment, data.ban_user)


# --- жалобы на контент (UC-10) ---
@router.get("/reports", response_model=list[ReportOut])
def list_reports(
    status: DisputeStatus | None = None,
    target_type: ReportTarget | None = None,
    service: ReportService = Depends(get_report_service),
):
    return service.list_for_moderation(status, target_type)


@router.post("/reports/{report_id}/resolve", response_model=ReportOut)
def resolve_report(
    report_id: int,
    data: ReportResolve,
    mod: CurrentUser = Depends(require_moderator),
    service: AdminService = Depends(get_admin_service),
):
    """hide_item | delete_message | dismiss; опционально ban_user."""
    return service.resolve_report(report_id, mod.id, data.action, data.comment, data.ban_user)


# --- пользователи ---
@router.post("/users/{user_id}/ban")
def ban_user(
    user_id: int,
    reason: str = "",
    mod: CurrentUser = Depends(require_moderator),
    service: AdminService = Depends(get_admin_service),
):
    user = service.ban_user(user_id, mod.id, reason)
    return {"id": user.id, "status": user.status.value}


@router.post("/users/{user_id}/unban")
def unban_user(
    user_id: int,
    service: AdminService = Depends(get_admin_service),
):
    user = service.unban_user(user_id)
    return {"id": user.id, "status": user.status.value}


# --- категории (CRUD) ---
@router.post("/categories", response_model=AdminCategoryOut, status_code=201)
def create_category(
    data: CategoryCreate,
    service: CategoryService = Depends(get_category_service),
):
    return service.create_category(data.model_dump())
