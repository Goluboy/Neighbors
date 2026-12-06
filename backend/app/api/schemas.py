"""Pydantic-схемы запросов/ответов API."""

from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.domain.enums import DisputeStatus, NotificationType, ReportTarget


# ---------- Auth (UC-1) ----------
class SendEmailCodeRequest(BaseModel):
    email: EmailStr
    purpose: Literal["registration", "password_reset"] = "registration"


class RegisterRequest(BaseModel):
    email: EmailStr
    code: str
    password: str = Field(min_length=8, max_length=128)
    name: str | None = None


class SendCodeResponse(BaseModel):
    code_ttl_seconds: int
    retry_after_seconds: int


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PasswordResetRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str = Field(min_length=8, max_length=128)


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    expires_in: int
    is_new_user: bool
    user: "UserPublic"


class RefreshRequest(BaseModel):
    refresh_token: str


# ---------- Users / Profile (UC-2, UC-7) ----------
class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str | None = None
    avatar_url: str | None = None
    rating: float | None = None
    reviews_count: int = 0


class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    phone: str | None = None
    name: str | None = None
    bio: str | None = None
    latitude: Decimal | None = None
    longitude: Decimal | None = None
    address_text: str | None = None
    role: str
    status: str
    wallet_total: Decimal = Decimal("0")
    wallet_held: Decimal = Decimal("0")


class UserUpdate(BaseModel):
    name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None


class LocationUpdate(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    address_text: str | None = None


# ---------- Categories ----------
class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str | None = None
    icon_url: str | None = None


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str = Field(min_length=1, max_length=50)
    description: str | None = None
    icon_url: str | None = Field(default=None, max_length=500)
    is_active: bool = True
    sort_order: int = 0


class AdminCategoryOut(CategoryOut):
    is_active: bool
    sort_order: int


# ---------- Items (UC-6) ----------
class ItemCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str | None = None
    category_id: int
    deposit_amount: Decimal = Decimal("0")
    format: str = "free"  # free | barter | money


class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    category: CategoryOut
    deposit_amount: Decimal
    status: str
    owner: UserPublic
    main_photo_url: str | None = None
    distance_m: int | None = None  # только в выдаче; адрес владельца не раскрывается


class ItemUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = None
    category_id: int | None = None
    deposit_amount: Decimal | None = None
    format: str | None = None


class PhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    url: str
    is_main: bool


# ---------- Bookings (UC-3..5) ----------
class BookingCreate(BaseModel):
    item_id: int
    start_date: datetime
    end_date: datetime


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    item_id: int
    renter_id: int
    status: str
    deposit_held_amount: Decimal
    start_date: datetime | None
    end_date: datetime | None
    created_at: datetime


# ---------- Chat (UC-4) ----------
class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_id: int
    sender_id: int
    content: str
    is_read: bool
    created_at: datetime


# ---------- Reviews (UC-5) ----------
class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=500)


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_id: int
    reviewer_id: int
    reviewee_id: int
    rating: int
    comment: str | None
    is_visible: bool
    created_at: datetime


# ---------- Wallet (UC-7) ----------
class WalletOut(BaseModel):
    total: Decimal
    held: Decimal
    available: Decimal


class TopUpRequest(BaseModel):
    amount: Decimal = Field(gt=0)


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    amount: Decimal
    booking_id: int | None
    created_at: datetime


# ---------- Notifications (UC-8) ----------
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    message: str
    is_read: bool
    created_at: datetime


class NotificationSettingsOut(BaseModel):
    email_enabled: bool
    push_enabled: bool
    types: dict[str, bool]


class NotificationSettingsUpdate(BaseModel):
    email_enabled: bool = True
    push_enabled: bool = True
    types: dict[str, bool] = Field(default_factory=dict)

    @field_validator("types")
    @classmethod
    def _known_types_only(cls, value: dict[str, bool]) -> dict[str, bool]:
        unknown = set(value) - {type_.value for type_ in NotificationType}
        if unknown:
            raise ValueError(f"Unknown notification types: {', '.join(sorted(unknown))}")
        return value


# ---------- Reports / Disputes (UC-9, UC-10) ----------
class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    target_type: ReportTarget
    target_id: int
    reporter_id: int
    reason: str
    status: DisputeStatus
    resolution: str | None
    created_at: datetime


class ReportCreate(BaseModel):
    target_type: ReportTarget
    target_id: int
    reason: str = Field(min_length=10)


class DisputePhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    url: str
    is_main: bool


class DisputeItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    category: CategoryOut
    deposit_amount: Decimal
    format: str
    status: str
    owner: UserPublic
    photos: list[DisputePhotoOut]


class DisputeBookingOut(BaseModel):
    id: int
    item_id: int
    renter_id: int
    owner_id: int
    status: str
    deposit_held_amount: Decimal
    start_date: datetime | None
    end_date: datetime | None
    created_at: datetime
    item: DisputeItemOut
    renter: UserPublic
    owner: UserPublic


class DisputeContextOut(BaseModel):
    id: int
    booking_id: int
    status: DisputeStatus
    reason: str
    resolution: str | None
    created_at: datetime
    booking: DisputeBookingOut
    chat_messages: list[MessageOut]


class DisputeResolve(BaseModel):
    action: str = Field(pattern="^(refund|charge|dismiss)$")
    comment: str = Field(min_length=1)
    ban_user: bool = False


class DisputeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_id: int | None
    status: DisputeStatus
    reason: str
    resolution: str | None
    created_at: datetime


class ReportResolve(BaseModel):
    action: str = Field(pattern="^(hide_item|delete_message|dismiss)$")
    comment: str = Field(min_length=1)
    ban_user: bool = False


# ---------- Errors ----------
class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


TokenResponse.model_rebuild()
ItemOut.model_rebuild()
