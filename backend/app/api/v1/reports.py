"""Reports endpoints (UC-10). Автор жалобы скрыт от целевого пользователя."""

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_report_service
from app.api.schemas import ReportCreate, ReportOut
from app.domain.identity import CurrentUser
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("", response_model=ReportOut, status_code=201)
def create_report(
    data: ReportCreate,
    user: CurrentUser = Depends(get_current_user),
    service: ReportService = Depends(get_report_service),
):
    return service.create_report(user.id, data.target_type, data.target_id, data.reason)


@router.get("/me", response_model=list[ReportOut])
def my_reports(
    user: CurrentUser = Depends(get_current_user),
    service: ReportService = Depends(get_report_service),
):
    return service.list_mine(user.id)
