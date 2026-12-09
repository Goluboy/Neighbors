"""Правила загрузки фото объявления (UC-6)."""

import uuid

from app.core.exceptions import InvalidPhotoError

MAX_PHOTO_BYTES = 5 * 1024 * 1024
ALLOWED_MIME_TYPES = ("image/jpeg", "image/png", "image/webp")
_EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


def validate_photo(data: bytes, content_type: str | None) -> None:
    if content_type not in ALLOWED_MIME_TYPES:
        raise InvalidPhotoError("Разрешены только изображения JPEG, PNG и WebP")
    if not data:
        raise InvalidPhotoError("Файл пуст")
    if len(data) > MAX_PHOTO_BYTES:
        raise InvalidPhotoError("Файл превышает 5 МБ")


def build_photo_key(item_id: int, content_type: str) -> str:
    return f"items/{item_id}/{uuid.uuid4().hex}.{_EXTENSIONS[content_type]}"
