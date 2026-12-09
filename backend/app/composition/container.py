"""Composition root: единственное место, где порты связываются с адаптерами.

FastAPI-зависимости (app/api/deps.py) берут сервисы отсюда. Подмена реализаций
(Redis -> InMemory, S3 -> Local) — только здесь или через dependency_overrides в тестах.
"""

from functools import lru_cache

from app.core.config import settings
from app.domain.ports.repositories import (
    CodeStoragePort,
    EmailSenderPort,
    EventBusPort,
    SmsSenderPort,
)
from app.infrastructure.email import ConsoleEmailSender, SmtpEmailSender
from app.infrastructure.eventbus_redis import InMemoryEventBus
from app.infrastructure.sms import ConsoleSmsSender, InMemoryCodeStorage, generate_code


@lru_cache
def get_code_factory():
    stub_mode = settings.SMS_PROVIDER == "stub"
    return lambda: generate_code(stub_mode=stub_mode)


@lru_cache
def get_sms_sender() -> SmsSenderPort:
    # TODO(prod): по settings.SMS_PROVIDER выбирать реальный шлюз
    return ConsoleSmsSender()


@lru_cache
def get_email_sender() -> EmailSenderPort:
    if settings.EMAIL_PROVIDER == "stub":
        return ConsoleEmailSender()
    if settings.EMAIL_PROVIDER == "smtp":
        if not settings.EMAIL_SMTP_HOST:
            raise ValueError("EMAIL_SMTP_HOST is required when EMAIL_PROVIDER=smtp")
        return SmtpEmailSender(
            host=settings.EMAIL_SMTP_HOST,
            port=settings.EMAIL_SMTP_PORT,
            username=settings.EMAIL_SMTP_USERNAME,
            password=settings.EMAIL_SMTP_PASSWORD,
            from_address=settings.EMAIL_FROM_ADDRESS,
        )
    raise ValueError(f"Unsupported EMAIL_PROVIDER: {settings.EMAIL_PROVIDER}")


@lru_cache
def get_code_storage() -> CodeStoragePort:
    # TODO(prod): RedisCodeStorage(settings.REDIS_URL)
    return InMemoryCodeStorage()


@lru_cache
def get_event_bus() -> EventBusPort:
    # TODO(prod): RedisEventBus(settings.REDIS_URL)
    return InMemoryEventBus()


@lru_cache
def get_file_storage():
    from app.infrastructure.storage_s3 import S3FileStorage  # лениво: boto3 не обязателен в тестах

    return S3FileStorage()


@lru_cache
def get_photo_processor():
    from app.infrastructure.images import process_photo

    return process_photo
