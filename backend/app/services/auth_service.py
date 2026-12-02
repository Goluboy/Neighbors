"""Use-case сервис авторизации (UC-1): регистрация, вход и сброс пароля по email."""

from collections.abc import Callable
from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.core.exceptions import ConflictError, DomainError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.domain.ports.repositories import (
    CodeStoragePort,
    EmailSenderPort,
    RefreshTokenRepository,
    UserRepository,
    WalletRepository,
)


class InvalidCodeError(DomainError):
    """Неверный или истёкший код подтверждения."""

    code = "INVALID_CODE"
    http_status = 400


class InvalidCredentialsError(DomainError):
    """Неверный email или пароль."""

    code = "INVALID_CREDENTIALS"
    http_status = 401


class WrongPasswordError(DomainError):
    """Неверный текущий пароль при смене пароля."""

    code = "INVALID_PASSWORD"
    http_status = 400


class AccountLockedError(DomainError):
    """Вход заблокирован после серии неудачных попыток."""

    code = "ACCOUNT_LOCKED"
    http_status = 429


class ResendTooSoonError(DomainError):
    """Повторная отправка ограничена таймаутом (бизнес-правило UC-1)."""

    code = "RESEND_TOO_SOON"
    http_status = 429


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime) -> datetime:
    """SQLite returns naive datetimes; treat stored values as UTC."""
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


class AuthService:
    EMAIL_COOLDOWN_SECONDS = 60
    MAX_FAILED_LOGINS = 5
    LOCKOUT_MINUTES = 15
    CODE_PURPOSES = {"registration", "password_reset"}

    def __init__(
        self,
        *,
        uow,
        users: UserRepository,
        wallets: WalletRepository,
        refresh_tokens: RefreshTokenRepository,
        email: EmailSenderPort,
        codes: CodeStoragePort,
        new_code: Callable[[], str],
    ):
        self.uow = uow
        self.users = users
        self.wallets = wallets
        self.refresh_tokens = refresh_tokens
        self.email = email
        self.codes = codes
        self.new_code = new_code

    def send_email_code(self, email: str, purpose: str) -> None:
        if purpose not in self.CODE_PURPOSES:
            raise DomainError("Недопустимое назначение кода")
        code_key = self._code_key(email, purpose)
        if not self.codes.can_resend(code_key, self.EMAIL_COOLDOWN_SECONDS):
            raise ResendTooSoonError("Код уже отправлен, попробуйте позже")
        code = self.new_code()
        self.codes.save(code_key, code, settings.VERIFICATION_CODE_TTL_SECONDS)
        self.email.send(_normalize_email(email), f"Ваш код подтверждения: {code}")

    def register(self, email: str, code: str, password: str, name: str | None = None):
        email = _normalize_email(email)
        if not self.codes.check_and_consume(
            self._code_key(email, "registration"), code, settings.VERIFICATION_MAX_ATTEMPTS
        ):
            raise InvalidCodeError("Неверный или истёкший код")
        if self.users.get_by_email(email) is not None:
            raise ConflictError("Аккаунт с таким email уже существует")

        now = _now()
        user = self.users.add(
            dict(
                email=email,
                email_verified_at=now,
                password_hash=hash_password(password),
                password_updated_at=now,
                name=name,
            )
        )
        self.wallets.add(dict(user_id=user.id, total_balance=0, held_balance=0))
        tokens = self._issue_tokens(user, is_new_user=True)
        self.uow.commit()
        return tokens

    def login(self, email: str, password: str):
        email = _normalize_email(email)
        now = _now()
        user = self.users.get_by_email(email)
        if user is not None and self._is_locked(user, now):
            raise AccountLockedError("Вход временно заблокирован, попробуйте позже")

        if user is None or not verify_password(password, user.password_hash):
            if user is not None:
                self._record_failed_login(user, now)
            raise InvalidCredentialsError("Неверный email или пароль")

        user.failed_login_attempts = 0
        user.locked_until = None
        tokens = self._issue_tokens(user, is_new_user=False)
        self.uow.commit()
        return tokens

    def refresh(self, refresh_token: str):
        payload = self._decode_refresh(refresh_token)
        stored = self.refresh_tokens.get_by_hash(hash_token(refresh_token))
        now = _now()
        if stored is None or stored.revoked_at is not None or _as_utc(stored.expires_at) <= now:
            raise InvalidCredentialsError("Недействительный refresh-токен")

        user = self.users.get(int(payload["sub"]))
        if user is None:
            raise InvalidCredentialsError("Недействительный refresh-токен")

        stored.revoked_at = now
        tokens = self._issue_tokens(user, is_new_user=False)
        self.uow.commit()
        return tokens

    def logout(self, user_id: int) -> None:
        self.refresh_tokens.revoke_all_for_user(user_id)
        self.uow.commit()

    def reset_password(self, email: str, code: str, new_password: str) -> None:
        email = _normalize_email(email)
        if not self.codes.check_and_consume(
            self._code_key(email, "password_reset"), code, settings.VERIFICATION_MAX_ATTEMPTS
        ):
            raise InvalidCodeError("Неверный или истёкший код")
        user = self.users.get_by_email(email)
        if user is None:
            raise InvalidCodeError("Неверный или истёкший код")

        self._set_password(user, new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        self.refresh_tokens.revoke_all_for_user(user.id)
        self.uow.commit()

    def change_password(self, user_id: int, current_password: str, new_password: str) -> None:
        user = self.users.get(user_id)
        if user is None:
            raise InvalidCredentialsError("Пользователь не найден")
        if not verify_password(current_password, user.password_hash):
            raise WrongPasswordError("Неверный текущий пароль")

        self._set_password(user, new_password)
        self.refresh_tokens.revoke_all_for_user(user.id)
        self.uow.commit()

    def _issue_tokens(self, user, *, is_new_user: bool) -> dict:
        access_token = create_access_token(user.id)
        refresh_token = create_refresh_token(user.id)
        self.refresh_tokens.add(
            dict(
                user_id=user.id,
                token_hash=hash_token(refresh_token),
                expires_at=_now() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
            )
        )
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            "is_new_user": is_new_user,
            "user": user,
        }

    def _set_password(self, user, new_password: str) -> None:
        now = _now()
        user.password_hash = hash_password(new_password)
        user.password_updated_at = now

    def _record_failed_login(self, user, now: datetime) -> None:
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= self.MAX_FAILED_LOGINS:
            user.failed_login_attempts = 0
            user.locked_until = now + timedelta(minutes=self.LOCKOUT_MINUTES)
            self.uow.commit()
            raise AccountLockedError("Вход временно заблокирован, попробуйте позже")
        self.uow.commit()

    def _is_locked(self, user, now: datetime) -> bool:
        return user.locked_until is not None and _as_utc(user.locked_until) > now

    @staticmethod
    def _decode_refresh(refresh_token: str) -> dict:
        try:
            payload = decode_token(refresh_token)
        except ValueError:
            raise InvalidCredentialsError("Недействительный refresh-токен")
        if payload.get("type") != "refresh":
            raise InvalidCredentialsError("Недействительный refresh-токен")
        return payload

    @staticmethod
    def _code_key(email: str, purpose: str) -> str:
        return f"email:{purpose}:{_normalize_email(email)}"
