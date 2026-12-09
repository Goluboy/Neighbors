"""Notifications endpoints (UC-8)."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_notification_service
from app.api.schemas import NotificationOut, NotificationSettingsOut, NotificationSettingsUpdate
from app.domain.identity import CurrentUser
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    cursor: str | None = None,
    limit: int = 20,
    user: CurrentUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    rows, _ = service.list_notifications(user.id, cursor, limit)
    return rows


@router.post("/read")
def mark_read(
    ids: list[int] | None = None,
    all_: bool = False,
    user: CurrentUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    service.mark_read(user.id, ids, all_)


@router.get("/settings", response_model=NotificationSettingsOut)
def get_settings_endpoint(
    user: CurrentUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return service.get_settings(user.id)


@router.put("/settings", response_model=NotificationSettingsOut)
def update_settings(
    data: NotificationSettingsUpdate,
    user: CurrentUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    """Настройки применяются к новым событиям."""
    return service.update_settings(user.id, data.model_dump())
