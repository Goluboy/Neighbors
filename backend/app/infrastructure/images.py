"""Сжатие фото объявления: EXIF-поворот, длинная сторона 1600 px, JPEG/WebP quality 85."""

import io

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.exceptions import InvalidPhotoError

MAX_EDGE = 1600
JPEG_QUALITY = 85
_MIME_BY_FORMAT = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}


def process_photo(data: bytes, content_type: str) -> tuple[bytes, str]:
    try:
        with Image.open(io.BytesIO(data)) as source:
            image_format = source.format
            if image_format not in _MIME_BY_FORMAT:
                raise InvalidPhotoError("Разрешены только изображения JPEG, PNG и WebP")
            image = ImageOps.exif_transpose(source)
            image.thumbnail((MAX_EDGE, MAX_EDGE))
            output = io.BytesIO()
            if image_format == "JPEG":
                if image.mode not in ("RGB", "L"):
                    image = image.convert("RGB")
                image.save(output, format="JPEG", quality=JPEG_QUALITY)
            elif image_format == "WEBP":
                image.save(output, format="WEBP", quality=JPEG_QUALITY)
            else:
                image.save(output, format="PNG", optimize=True)
    except (UnidentifiedImageError, OSError):
        raise InvalidPhotoError("Не удалось прочитать изображение") from None
    return output.getvalue(), _MIME_BY_FORMAT[image_format]
