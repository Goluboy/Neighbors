"""Auth endpoints (UC-1): регистрация, вход и сброс пароля по email."""

from fastapi import APIRouter, Depends

from app.api.deps import get_auth_service, get_current_user
from app.api.schemas import (
    LoginRequest,
    PasswordChangeRequest,
    PasswordResetRequest,
    RefreshRequest,
    RegisterRequest,
    SendCodeResponse,
    SendEmailCodeRequest,
    TokenResponse,
)
from app.core.config import settings
from app.domain.identity import CurrentUser
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/email/send-code", response_model=SendCodeResponse)
def send_email_code(data: SendEmailCodeRequest, service: AuthService = Depends(get_auth_service)):
    service.send_email_code(data.email, data.purpose)
    return {
        "code_ttl_seconds": settings.VERIFICATION_CODE_TTL_SECONDS,
        "retry_after_seconds": service.EMAIL_COOLDOWN_SECONDS,
    }


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(data: RegisterRequest, service: AuthService = Depends(get_auth_service)):
    return service.register(data.email, data.code, data.password, data.name)


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, service: AuthService = Depends(get_auth_service)):
    return service.login(data.email, data.password)


@router.post("/refresh", response_model=TokenResponse)
def refresh(data: RefreshRequest, service: AuthService = Depends(get_auth_service)):
    return service.refresh(data.refresh_token)


@router.post("/logout", status_code=204)
def logout(
    user: CurrentUser = Depends(get_current_user),
    service: AuthService = Depends(get_auth_service),
):
    service.logout(user.id)
    return None


@router.post("/password/reset", status_code=204)
def reset_password(data: PasswordResetRequest, service: AuthService = Depends(get_auth_service)):
    service.reset_password(data.email, data.code, data.new_password)
    return None


@router.post("/password/change", status_code=204)
def change_password(
    data: PasswordChangeRequest,
    user: CurrentUser = Depends(get_current_user),
    service: AuthService = Depends(get_auth_service),
):
    service.change_password(user.id, data.current_password, data.new_password)
    return None
