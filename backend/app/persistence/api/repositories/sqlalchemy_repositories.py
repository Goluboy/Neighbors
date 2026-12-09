"""Реализации портов репозиториев на SQLAlchemy (adapter-слой).

Репозитории — единственное место, где services-слой соприкасается с ORM.
Порты объявлены в app/domain/ports/repositories.py.
"""

from datetime import datetime, timezone
from typing import Iterable

from sqlalchemy import func as sa_func
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError
from app.domain.enums import BookingStatus, ItemStatus
from app.domain.ports.repositories import (
    BookingRepository,
    CategoryRepository,
    DisputeRepository,
    ItemPhotoRepository,
    ItemRepository,
    MessageRepository,
    NotificationRepository,
    NotificationSettingsRepository,
    RefreshTokenRepository,
    ReviewRepository,
    TransactionRepository,
    UserRepository,
    WalletRepository,
)
from app.persistence import models as m


class BaseSqlRepo:
    model = None  # тип subclass

    def __init__(self, db: Session):
        self.db = db

    def get(self, entity_id: int):
        return self.db.get(self.model, entity_id)

    def add(self, values: dict):
        entity = self.model(**values)
        self.db.add(entity)
        self.db.flush()
        return entity

    def delete(self, entity):
        self.db.delete(entity)
        self.db.flush()


class SqlUserRepository(BaseSqlRepo, UserRepository):
    model = m.User

    def get_by_email(self, email: str):
        return self.db.scalar(select(m.User).where(m.User.email == email))

    def list_active(self, offset: int = 0, limit: int = 50):
        stmt = (
            select(m.User).where(m.User.status == m.UserStatus.active).offset(offset).limit(limit)
        )
        return list(self.db.scalars(stmt))


class SqlRefreshTokenRepository(BaseSqlRepo, RefreshTokenRepository):
    model = m.RefreshToken

    def get_by_hash(self, token_hash: str):
        return self.db.scalar(select(m.RefreshToken).where(m.RefreshToken.token_hash == token_hash))

    def revoke_all_for_user(self, user_id: int) -> int:
        result = self.db.execute(
            update(m.RefreshToken)
            .where(m.RefreshToken.user_id == user_id, m.RefreshToken.revoked_at.is_(None))
            .values(revoked_at=datetime.now(timezone.utc))
        )
        self.db.flush()
        return result.rowcount


class SqlWalletRepository(BaseSqlRepo, WalletRepository):
    model = m.Wallet

    def get_for_update(self, user_id: int):
        stmt = select(m.Wallet).where(m.Wallet.user_id == user_id).with_for_update()
        return self.db.scalar(stmt)

    def get_by_user(self, user_id: int):
        return self.db.scalar(select(m.Wallet).where(m.Wallet.user_id == user_id))


def _decode_cursor(cursor: str | None) -> int:
    """Курсор — id последней видимой записи (keyset-пагинация)."""
    try:
        return int(cursor) if cursor else 0
    except (TypeError, ValueError):
        return 0


class SqlItemRepository(BaseSqlRepo, ItemRepository):
    model = m.Item

    def get_for_update(self, item_id: int):
        stmt = select(m.Item).where(m.Item.id == item_id).with_for_update()
        return self.db.scalar(stmt)

    def list_by_owner(self, owner_id: int, status: str | None = None):
        stmt = select(m.Item).where(m.Item.owner_id == owner_id)
        if status:
            stmt = stmt.where(m.Item.status == ItemStatus(status))
        return list(self.db.scalars(stmt.order_by(m.Item.created_at.desc())))

    def search(self, *, lat, lon, radius_km, mode, category_id, q, availability, cursor, limit):
        """Витрина UC-3.

        TODO(prod): заменить на PostGIS ST_DWithin + ST_Distance; здесь — каркас:
        фильтрация по категории/поиску/доступности + keyset-пагинация, расстояние
        считается приложением (haversine) для режима local.
        """
        stmt = select(m.Item).where(m.Item.status != ItemStatus.hidden)
        if category_id:
            stmt = stmt.where(m.Item.category_id == category_id)
        if q:
            like = f"%{q.lower()}%"
            stmt = stmt.where(
                or_(
                    sa_func.lower(m.Item.title).like(like),
                    sa_func.lower(m.Item.description).like(like),
                )
            )
        if availability == "available":
            stmt = stmt.where(m.Item.status == ItemStatus.available)
        elif availability == "busy":
            stmt = stmt.where(m.Item.status.in_([ItemStatus.booked, ItemStatus.rented]))
        last_id = _decode_cursor(cursor)
        if last_id:
            stmt = stmt.where(m.Item.id < last_id)
        stmt = stmt.order_by(m.Item.id.desc()).limit(limit + 1)
        rows = list(self.db.scalars(stmt))
        next_cursor = str(rows[limit - 1].id) if len(rows) > limit else None
        items = [
            (it, None) for it in rows[:limit]
        ]  # (item, distance_m) — distance считает GeoService
        return items, next_cursor


class SqlItemPhotoRepository(BaseSqlRepo, ItemPhotoRepository):
    model = m.ItemPhoto

    def list_by_item(self, item_id: int):
        stmt = select(m.ItemPhoto).where(m.ItemPhoto.item_id == item_id).order_by(m.ItemPhoto.id)
        return list(self.db.scalars(stmt))


class SqlBookingRepository(BaseSqlRepo, BookingRepository):
    model = m.Booking

    def get_for_update(self, booking_id: int):
        stmt = select(m.Booking).where(m.Booking.id == booking_id).with_for_update()
        return self.db.scalar(stmt)

    def _list(self, column, user_id: int, status: str | None):
        stmt = select(m.Booking).where(column == user_id)
        if status:
            from app.domain.enums import BookingStatus

            stmt = stmt.where(m.Booking.status == BookingStatus(status))
        return list(self.db.scalars(stmt.order_by(m.Booking.created_at.desc())))

    def list_for_renter(self, renter_id: int, status: str | None):
        return self._list(m.Booking.renter_id, renter_id, status)

    def list_for_owner(self, owner_id: int, status: str | None):
        stmt = (
            select(m.Booking)
            .join(m.Item, m.Booking.item_id == m.Item.id)
            .where(m.Item.owner_id == owner_id)
        )
        if status:
            from app.domain.enums import BookingStatus

            stmt = stmt.where(m.Booking.status == BookingStatus(status))
        return list(self.db.scalars(stmt.order_by(m.Booking.created_at.desc())))


class SqlCategoryRepository(BaseSqlRepo, CategoryRepository):
    model = m.Category

    def add(self, values: dict):
        try:
            with self.db.begin_nested():
                return super().add(values)
        except IntegrityError as exc:
            if self.get_by_slug(values["slug"]) is None:
                raise
            raise ConflictError("Категория с таким slug уже существует") from exc

    def list_active(self):
        stmt = (
            select(m.Category).where(m.Category.is_active.is_(True)).order_by(m.Category.sort_order)
        )
        return list(self.db.scalars(stmt))

    def get_by_slug(self, slug: str):
        return self.db.scalar(select(m.Category).where(m.Category.slug == slug))


class SqlMessageRepository(BaseSqlRepo, MessageRepository):
    model = m.Message

    def list_by_booking(self, booking_id: int, cursor: str | None, limit: int):
        stmt = select(m.Message).where(m.Message.booking_id == booking_id)
        last_id = _decode_cursor(cursor)
        if last_id:
            stmt = stmt.where(m.Message.id > last_id)
        stmt = stmt.order_by(m.Message.id).limit(limit + 1)
        rows = list(self.db.scalars(stmt))
        next_cursor = str(rows[limit - 1].id) if len(rows) > limit else None
        return rows[:limit], next_cursor

    def mark_read_until(self, booking_id: int, user_id: int, until_message_id: int) -> int:
        stmt = (
            update(m.Message)
            .where(
                m.Message.booking_id == booking_id,
                m.Message.sender_id != user_id,
                m.Message.id <= until_message_id,
                m.Message.is_read.is_(False),
            )
            .values(is_read=True)
        )
        return self.db.execute(stmt).rowcount or 0

    def unread_count(self, user_id: int) -> int:
        stmt = (
            select(sa_func.count(m.Message.id))
            .join(m.Booking, m.Message.booking_id == m.Booking.id)
            .join(m.Item, m.Booking.item_id == m.Item.id)
            .where(
                or_(m.Booking.renter_id == user_id, m.Item.owner_id == user_id),
                m.Message.sender_id != user_id,
                m.Message.is_read.is_(False),
            )
        )
        return self.db.scalar(stmt) or 0


class SqlReviewRepository(BaseSqlRepo, ReviewRepository):
    model = m.Review

    def list_for_booking(self, booking_id: int):
        return list(self.db.scalars(select(m.Review).where(m.Review.booking_id == booking_id)))

    def publish_expired(
        self,
        cutoff: datetime,
        *,
        booking_id: int | None = None,
        reviewee_id: int | None = None,
    ) -> int:
        returned_bookings = select(m.Booking.id).where(
            m.Booking.status == BookingStatus.returned,
            m.Booking.updated_at <= cutoff,
        )
        stmt = update(m.Review).where(
            m.Review.is_visible.is_(False),
            m.Review.booking_id.in_(returned_bookings),
        )
        if booking_id is not None:
            stmt = stmt.where(m.Review.booking_id == booking_id)
        if reviewee_id is not None:
            stmt = stmt.where(m.Review.reviewee_id == reviewee_id)
        return self.db.execute(stmt.values(is_visible=True)).rowcount or 0

    def list_visible_for_user(self, user_id: int, cursor: str | None, limit: int):
        stmt = select(m.Review).where(
            m.Review.reviewee_id == user_id, m.Review.is_visible.is_(True)
        )
        last_id = _decode_cursor(cursor)
        if last_id:
            stmt = stmt.where(m.Review.id < last_id)
        stmt = stmt.order_by(m.Review.id.desc()).limit(limit + 1)
        rows = list(self.db.scalars(stmt))
        next_cursor = str(rows[limit - 1].id) if len(rows) > limit else None
        return rows[:limit], next_cursor

    def rating_summary(self, user_id: int):
        stmt = select(sa_func.avg(m.Review.rating), sa_func.count(m.Review.rating)).where(
            m.Review.reviewee_id == user_id, m.Review.is_visible.is_(True)
        )
        avg, cnt = self.db.execute(stmt).one()
        return (round(float(avg), 2) if avg is not None else None), int(cnt or 0)


class SqlTransactionRepository(BaseSqlRepo, TransactionRepository):
    model = m.WalletTransaction

    def list_by_user(self, user_id: int, type_: str | None, cursor: str | None, limit: int):
        from app.domain.enums import TransactionType

        stmt = select(m.WalletTransaction).where(m.WalletTransaction.user_id == user_id)
        if type_:
            stmt = stmt.where(m.WalletTransaction.type == TransactionType(type_))
        last_id = _decode_cursor(cursor)
        if last_id:
            stmt = stmt.where(m.WalletTransaction.id < last_id)
        stmt = stmt.order_by(m.WalletTransaction.id.desc()).limit(limit + 1)
        rows = list(self.db.scalars(stmt))
        next_cursor = str(rows[limit - 1].id) if len(rows) > limit else None
        return rows[:limit], next_cursor


class SqlDisputeRepository(BaseSqlRepo, DisputeRepository):
    model = m.Dispute

    def list_by_status(self, status: str) -> Iterable:
        stmt = select(m.Dispute).where(m.Dispute.status == status).order_by(m.Dispute.created_at)
        return list(self.db.scalars(stmt))

    def get_context(self, dispute_id: int):
        dispute = self.get(dispute_id)
        if dispute is None or dispute.kind != "booking" or dispute.booking_id is None:
            return None
        booking = self.db.get(m.Booking, dispute.booking_id)
        if booking is None:
            return None
        messages = self.db.scalars(
            select(m.Message)
            .where(m.Message.booking_id == booking.id)
            .order_by(m.Message.created_at, m.Message.id)
        ).all()
        return dispute, booking, messages

    def list_content(
        self,
        *,
        reporter_id: int | None,
        status: str | None,
        target_type: str | None,
    ) -> Iterable:
        stmt = select(m.Dispute).where(m.Dispute.kind == "content")
        if reporter_id is not None:
            stmt = stmt.where(m.Dispute.reporter_id == reporter_id)
        if status is not None:
            stmt = stmt.where(m.Dispute.status == status)
        if target_type == "item":
            stmt = stmt.where(m.Dispute.item_id.is_not(None))
        elif target_type == "message":
            stmt = stmt.where(m.Dispute.message_id.is_not(None))
        elif target_type == "user":
            stmt = stmt.where(m.Dispute.reported_user_id.is_not(None))
        return list(self.db.scalars(stmt.order_by(m.Dispute.created_at.desc())))


class SqlNotificationRepository(BaseSqlRepo, NotificationRepository):
    model = m.Notification

    def list_by_user(self, user_id: int, cursor: str | None, limit: int):
        stmt = select(m.Notification).where(m.Notification.user_id == user_id)
        last_id = _decode_cursor(cursor)
        if last_id:
            stmt = stmt.where(m.Notification.id < last_id)
        stmt = stmt.order_by(m.Notification.id.desc()).limit(limit + 1)
        rows = list(self.db.scalars(stmt))
        next_cursor = str(rows[limit - 1].id) if len(rows) > limit else None
        return rows[:limit], next_cursor

    def mark_read(self, user_id: int, ids: list[int] | None, all_: bool) -> int:
        stmt = update(m.Notification).where(
            m.Notification.user_id == user_id, m.Notification.is_read.is_(False)
        )
        if not all_:
            stmt = stmt.where(m.Notification.id.in_(ids or []))
        return self.db.execute(stmt.values(is_read=True)).rowcount or 0


class SqlNotificationSettingsRepository(BaseSqlRepo, NotificationSettingsRepository):
    model = m.NotificationSettings

    def get_by_user(self, user_id: int):
        return self.db.scalar(
            select(m.NotificationSettings).where(m.NotificationSettings.user_id == user_id)
        )


SQL_REPOSITORIES = {
    UserRepository: SqlUserRepository,
    WalletRepository: SqlWalletRepository,
    ItemRepository: SqlItemRepository,
    BookingRepository: SqlBookingRepository,
    CategoryRepository: SqlCategoryRepository,
    MessageRepository: SqlMessageRepository,
    ReviewRepository: SqlReviewRepository,
    TransactionRepository: SqlTransactionRepository,
    DisputeRepository: SqlDisputeRepository,
    NotificationRepository: SqlNotificationRepository,
    NotificationSettingsRepository: SqlNotificationSettingsRepository,
}
