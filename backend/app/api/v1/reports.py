"""Reports endpoints (UC-10). Автор жалобы скрыт от целевого пользователя."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_report_service
from app.api.schemas import ReportCreate, ReportOut
from app.domain.identity import CurrentUser
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("", status_code=202, openapi_extra={"x-implementation-status": "not_implemented"})
def create_report(data: ReportCreate, user: CurrentUser = Depends(get_current_user)):
    raise NotImplementedError  # создать Dispute(item|message|user), пометить цель


@router.get("/me", response_model=list[ReportOut])
def my_reports(
    user: CurrentUser = Depends(get_current_user),
    service: ReportService = Depends(get_report_service),
):
    return service.list_mine(user.id)
