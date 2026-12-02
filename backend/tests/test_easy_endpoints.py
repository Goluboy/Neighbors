"""Тесты лёгких ручек: брони, чат, кошелёк, уведомления, история и admin."""

from sqlalchemy import select

from app.core.security import create_access_token
from app.domain.enums import BookingStatus, ItemStatus, UserRole, UserStatus
from app.persistence.models import Booking, Category, Item, User, Wallet
from tests.factories import make_user


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def _category(db) -> Category:
    category = db.scalar(select(Category).where(Category.slug == "repair"))
    if category is None:
        category = Category(name="Ремонт", slug="repair")
        db.add(category)
        db.commit()
    return category


def test_booking_list_and_details_respect_participants(client, db_session):
    owner = make_user(phone="+79990000801")
    renter = make_user(phone="+79990000802")
    db_session.add_all([owner, renter])
    db_session.flush()
    db_session.add(Wallet(user_id=renter.id, total_balance=100, held_balance=0))
    category = _category(db_session)
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Дрель",
        deposit_amount=0,
        status=ItemStatus.available,
    )
    db_session.add(item)
    db_session.flush()
    booking = Booking(
        item_id=item.id,
        renter_id=renter.id,
        status=BookingStatus.approved,
        deposit_held_amount=0,
    )
    db_session.add(booking)
    db_session.commit()

    mine = client.get("/api/v1/bookings/me", headers=_headers(renter))
    owned = client.get("/api/v1/bookings/me?as_role=owner", headers=_headers(owner))
    details = client.get(f"/api/v1/bookings/{booking.id}", headers=_headers(renter))

    assert mine.status_code == 200
    assert owned.status_code == 200
    assert details.status_code == 200
    assert mine.json()[0]["id"] == booking.id


def test_chat_and_unread_count(client, db_session):
    owner = make_user(phone="+79990000811")
    renter = make_user(phone="+79990000812")
    db_session.add_all([owner, renter])
    db_session.flush()
    category = _category(db_session)
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Лестница",
        deposit_amount=0,
        status=ItemStatus.rented,
    )
    db_session.add(item)
    db_session.flush()
    booking = Booking(
        item_id=item.id,
        renter_id=renter.id,
        status=BookingStatus.rented,
        deposit_held_amount=0,
    )
    db_session.add(booking)
    db_session.commit()

    sent = client.post(
        f"/api/v1/bookings/{booking.id}/messages",
        json={"content": "Верну вечером"},
        headers=_headers(renter),
    )
    unread = client.get("/api/v1/chats/unread-count", headers=_headers(owner))

    assert sent.status_code == 201
    assert unread.status_code == 200
    assert unread.json()["total_unread"] == 1


def test_wallet_top_up_creates_transaction(client, db_session):
    user = make_user(phone="+79990000821")
    db_session.add(user)
    db_session.flush()
    db_session.add(Wallet(user_id=user.id, total_balance=10, held_balance=0))
    db_session.commit()

    response = client.post(
        "/api/v1/wallet/top-up",
        json={"amount": "25.50"},
        headers=_headers(user),
    )
    transactions = client.get("/api/v1/wallet/transactions", headers=_headers(user))

    assert response.status_code == 200
    assert response.json() == {"total": 35.5, "held": 0.0, "available": 35.5}
    assert transactions.status_code == 200
    assert transactions.json()[0]["type"] == "deposit"


def test_wallet_top_up_has_wallet_response_contract(client):
    operation = client.get("/openapi.json").json()["paths"]["/api/v1/wallet/top-up"]["post"]

    assert "x-implementation-status" not in operation
    assert (
        operation["responses"]["200"]["content"]["application/json"]["schema"]["$ref"]
        == "#/components/schemas/WalletOut"
    )


def test_notifications_and_history(client, db_session):
    user = make_user(phone="+79990000831")
    db_session.add(user)
    db_session.commit()

    history = client.get("/api/v1/users/me/history", headers=_headers(user))
    notifications = client.get("/api/v1/notifications", headers=_headers(user))

    assert history.status_code == 200
    assert history.json()["bookings"] == []
    assert notifications.status_code == 200
    assert notifications.json() == []


def test_moderator_can_unban_user(client, db_session):
    moderator = make_user(phone="+79990000841", role=UserRole.moderator)
    blocked = make_user(phone="+79990000842", status=UserStatus.blocked)
    db_session.add_all([moderator, blocked])
    db_session.commit()

    response = client.post(
        f"/api/v1/admin/users/{blocked.id}/unban",
        headers=_headers(moderator),
    )

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "active"
    db_session.refresh(blocked)
    assert blocked.status == UserStatus.active


def test_moderator_can_ban_user_and_user_sees_reason(client, db_session):
    moderator = make_user(phone="+79990000845", role=UserRole.moderator)
    user = make_user(phone="+79990000846")
    db_session.add_all([moderator, user])
    db_session.commit()

    response = client.post(
        f"/api/v1/admin/users/{user.id}/ban",
        params={"reason": "Repeated harassment"},
        headers=_headers(moderator),
    )

    assert response.status_code == 200, response.text
    assert response.json() == {"id": user.id, "status": "blocked"}

    blocked = client.get("/api/v1/users/me", headers=_headers(user))
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == "Account is blocked: Repeated harassment"


def test_moderator_cannot_ban_self_or_another_moderator(client, db_session):
    moderator = make_user(phone="+79990000847", role=UserRole.moderator)
    other_moderator = make_user(phone="+79990000848", role=UserRole.moderator)
    db_session.add_all([moderator, other_moderator])
    db_session.commit()

    self_ban = client.post(
        f"/api/v1/admin/users/{moderator.id}/ban",
        headers=_headers(moderator),
    )
    other_ban = client.post(
        f"/api/v1/admin/users/{other_moderator.id}/ban",
        headers=_headers(moderator),
    )

    assert self_ban.status_code == 403
    assert self_ban.json()["error"]["code"] == "PERMISSION_DENIED"
    assert other_ban.status_code == 403
    assert other_ban.json()["error"]["code"] == "PERMISSION_DENIED"


def test_ban_returns_404_for_unknown_user_and_requires_moderator(client, db_session):
    moderator = make_user(phone="+79990000849", role=UserRole.moderator)
    user = make_user(phone="+79990000850")
    db_session.add_all([moderator, user])
    db_session.commit()

    missing = client.post(
        "/api/v1/admin/users/999/ban",
        headers=_headers(moderator),
    )
    forbidden = client.post(
        f"/api/v1/admin/users/{user.id}/ban",
        headers=_headers(user),
    )

    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "NOT_FOUND"
    assert forbidden.status_code == 403


def test_repeated_ban_replaces_reason(client, db_session):
    moderator = make_user(phone="+79990000851", role=UserRole.moderator)
    user = make_user(phone="+79990000852")
    db_session.add_all([moderator, user])
    db_session.commit()

    for reason in ("First reason", "Updated reason"):
        response = client.post(
            f"/api/v1/admin/users/{user.id}/ban",
            params={"reason": reason},
            headers=_headers(moderator),
        )
        assert response.status_code == 200

    blocked = client.get("/api/v1/users/me", headers=_headers(user))
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == "Account is blocked: Updated reason"


def test_unban_clears_stored_reason(client, db_session):
    moderator = make_user(phone="+79990000853", role=UserRole.moderator)
    user = make_user(phone="+79990000854")
    db_session.add_all([moderator, user])
    db_session.commit()
    client.post(
        f"/api/v1/admin/users/{user.id}/ban",
        params={"reason": "Repeated harassment"},
        headers=_headers(moderator),
    )

    response = client.post(
        f"/api/v1/admin/users/{user.id}/unban",
        headers=_headers(moderator),
    )

    assert response.status_code == 200
    db_session.refresh(user)
    assert user.ban_reason is None


def test_unban_rejects_unknown_user_and_non_moderator(client, db_session):
    moderator = make_user(phone="+79990000843", role=UserRole.moderator)
    user = make_user(phone="+79990000844")
    db_session.add_all([moderator, user])
    db_session.commit()

    missing = client.post(
        "/api/v1/admin/users/999/unban",
        headers=_headers(moderator),
    )
    forbidden = client.post(
        f"/api/v1/admin/users/{user.id}/unban",
        headers=_headers(user),
    )

    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "NOT_FOUND"
    assert forbidden.status_code == 403
