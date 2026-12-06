from decimal import Decimal

from app.core.security import create_access_token
from app.domain.enums import (
    BookingStatus,
    DisputeKind,
    DisputeStatus,
    ItemStatus,
    NotificationType,
    UserRole,
    UserStatus,
)
from app.persistence.models import (
    Booking,
    Category,
    Dispute,
    Item,
    Message,
    Notification,
    User,
    Wallet,
    WalletTransaction,
)
from tests.factories import make_user


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def _dispute_fixture(db_session, *, deposit="100.00", kind=DisputeKind.booking):
    moderator = make_user(phone=f"+7999{id(db_session) % 100000:05d}1", role=UserRole.moderator)
    owner = make_user(phone=f"+7999{id(db_session) % 100000:05d}2")
    renter = make_user(phone=f"+7999{id(db_session) % 100000:05d}3")
    category = Category(name="Инструменты", slug=f"tools-{id(db_session)}")
    db_session.add_all([moderator, owner, renter, category])
    db_session.flush()
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Дрель",
        deposit_amount=Decimal(deposit),
        status=ItemStatus.rented,
    )
    db_session.add(item)
    db_session.flush()
    booking = Booking(
        item_id=item.id,
        renter_id=renter.id,
        status=BookingStatus.disputed,
        deposit_held_amount=Decimal(deposit),
    )
    db_session.add(booking)
    db_session.flush()
    db_session.add_all(
        [
            Wallet(user_id=renter.id, total_balance=Decimal("0"), held_balance=Decimal(deposit)),
            Wallet(user_id=owner.id, total_balance=Decimal("10.00"), held_balance=Decimal("0")),
        ]
    )
    dispute = Dispute(
        kind=kind.value,
        booking_id=booking.id if kind is DisputeKind.booking else None,
        reporter_id=owner.id,
        reported_user_id=renter.id,
        reason="Повреждён корпус",
    )
    db_session.add(dispute)
    db_session.commit()
    return moderator, owner, renter, item, booking, dispute


def _wallet(db_session, user):
    return db_session.query(Wallet).filter_by(user_id=user.id).one()


def test_refund_resolves_dispute_and_returns_deposit(client, db_session):
    moderator, owner, renter, item, booking, dispute = _dispute_fixture(db_session)

    response = client.post(
        f"/api/v1/admin/disputes/{dispute.id}/resolve",
        headers=_headers(moderator),
        json={"action": "refund", "comment": "Вещь возвращена без повреждений"},
    )

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "resolved"
    assert response.json()["resolution"] == "Вещь возвращена без повреждений"
    db_session.refresh(booking)
    db_session.refresh(item)
    db_session.refresh(dispute)
    assert booking.status == BookingStatus.returned
    assert item.status == ItemStatus.available
    assert dispute.moderator_id == moderator.id
    assert dispute.resolved_at is not None
    renter_wallet = _wallet(db_session, renter)
    assert renter_wallet.total_balance == Decimal("100.00")
    assert renter_wallet.held_balance == Decimal("0")
    release = (
        db_session.query(WalletTransaction)
        .filter_by(booking_id=booking.id, user_id=renter.id)
        .one()
    )
    assert release.type.value == "release"
    assert {n.user_id for n in db_session.query(Notification).all()} == {owner.id, renter.id}


def test_charge_moves_deposit_to_owner(client, db_session):
    moderator, owner, renter, item, booking, dispute = _dispute_fixture(db_session)

    response = client.post(
        f"/api/v1/admin/disputes/{dispute.id}/resolve",
        headers=_headers(moderator),
        json={"action": "charge", "comment": "Вещь повреждена"},
    )

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "resolved"
    db_session.refresh(booking)
    db_session.refresh(item)
    assert booking.status == BookingStatus.cancelled
    assert item.status == ItemStatus.available
    renter_wallet = _wallet(db_session, renter)
    owner_wallet = _wallet(db_session, owner)
    assert renter_wallet.total_balance == Decimal("0")
    assert renter_wallet.held_balance == Decimal("0")
    assert owner_wallet.total_balance == Decimal("110.00")
    renter_tx = (
        db_session.query(WalletTransaction)
        .filter_by(booking_id=booking.id, user_id=renter.id)
        .one()
    )
    assert renter_tx.type.value == "charge"
    owner_tx = (
        db_session.query(WalletTransaction).filter_by(booking_id=booking.id, user_id=owner.id).one()
    )
    assert owner_tx.type.value == "deposit"


def test_dismiss_returns_deposit_and_marks_dispute_dismissed(client, db_session):
    moderator, owner, renter, item, booking, dispute = _dispute_fixture(db_session)

    response = client.post(
        f"/api/v1/admin/disputes/{dispute.id}/resolve",
        headers=_headers(moderator),
        json={"action": "dismiss", "comment": "Претензия не подтверждена"},
    )

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "dismissed"
    db_session.refresh(booking)
    db_session.refresh(dispute)
    assert booking.status == BookingStatus.cancelled
    assert dispute.status == DisputeStatus.dismissed.value
    assert _wallet(db_session, renter).total_balance == Decimal("100.00")


def test_dispute_resolve_ban_user_blocks_reported_user(client, db_session):
    moderator, owner, renter, item, booking, dispute = _dispute_fixture(db_session)

    response = client.post(
        f"/api/v1/admin/disputes/{dispute.id}/resolve",
        headers=_headers(moderator),
        json={"action": "charge", "comment": "Порча вещи", "ban_user": True},
    )

    assert response.status_code == 200, response.text
    db_session.refresh(renter)
    assert renter.status == UserStatus.blocked
    assert renter.ban_reason == "Порча вещи"


def test_dispute_resolve_rejects_repeat_and_missing(client, db_session):
    moderator, owner, renter, item, booking, dispute = _dispute_fixture(db_session)
    client.post(
        f"/api/v1/admin/disputes/{dispute.id}/resolve",
        headers=_headers(moderator),
        json={"action": "refund", "comment": "Ok"},
    )

    repeat = client.post(
        f"/api/v1/admin/disputes/{dispute.id}/resolve",
        headers=_headers(moderator),
        json={"action": "refund", "comment": "Ok"},
    )
    missing = client.post(
        "/api/v1/admin/disputes/99999/resolve",
        headers=_headers(moderator),
        json={"action": "refund", "comment": "Ok"},
    )

    assert repeat.status_code == 409, repeat.text
    assert missing.status_code == 404, missing.text


def test_dispute_resolve_is_moderator_only(client, db_session):
    moderator, owner, renter, item, booking, dispute = _dispute_fixture(db_session)

    response = client.post(
        f"/api/v1/admin/disputes/{dispute.id}/resolve",
        headers=_headers(renter),
        json={"action": "refund", "comment": "Ok"},
    )

    assert response.status_code == 403


def _report_fixture(db_session, target="item"):
    moderator = make_user(phone=f"+7998{id(db_session) % 100000:05d}1", role=UserRole.moderator)
    reporter = make_user(phone=f"+7998{id(db_session) % 100000:05d}2")
    owner = make_user(phone=f"+7998{id(db_session) % 100000:05d}3")
    category = Category(name="Садовый", slug=f"garden-{id(db_session)}")
    db_session.add_all([moderator, reporter, owner, category])
    db_session.flush()
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Газонокосилка",
        status=ItemStatus.available,
    )
    db_session.add(item)
    db_session.flush()
    booking = Booking(item_id=item.id, renter_id=reporter.id)
    db_session.add(booking)
    db_session.flush()
    message = Message(booking_id=booking.id, sender_id=owner.id, content="Грубое сообщение")
    db_session.add(message)
    db_session.flush()
    report = Dispute(
        kind=DisputeKind.content.value,
        reporter_id=reporter.id,
        item_id=item.id if target == "item" else None,
        message_id=message.id if target == "message" else None,
        reported_user_id=owner.id if target == "user" else None,
        reason="Нарушение правил сообщества",
    )
    db_session.add(report)
    db_session.commit()
    return moderator, reporter, owner, item, message, report


def test_hide_item_report_hides_item_and_notifies_reporter(client, db_session):
    moderator, reporter, owner, item, message, report = _report_fixture(db_session)

    response = client.post(
        f"/api/v1/admin/reports/{report.id}/resolve",
        headers=_headers(moderator),
        json={"action": "hide_item", "comment": "Запрещённый товар"},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "resolved"
    assert body["resolution"] == "Запрещённый товар"
    assert body["target_type"] == "item"
    db_session.refresh(item)
    db_session.refresh(report)
    assert item.status == ItemStatus.hidden
    assert report.moderator_id == moderator.id
    assert report.resolved_at is not None
    notifications = db_session.query(Notification).all()
    assert [(n.user_id, n.type) for n in notifications] == [
        (reporter.id, NotificationType.dispute_update.value)
    ]


def test_delete_message_report_removes_message(client, db_session):
    moderator, reporter, owner, item, message, report = _report_fixture(db_session, "message")

    response = client.post(
        f"/api/v1/admin/reports/{report.id}/resolve",
        headers=_headers(moderator),
        json={"action": "delete_message", "comment": "Оскорбление"},
    )

    assert response.status_code == 200, response.text
    assert db_session.get(Message, message.id) is None
    db_session.refresh(report)
    assert report.status == DisputeStatus.resolved.value


def test_dismiss_report_leaves_target_and_marks_dismissed(client, db_session):
    moderator, reporter, owner, item, message, report = _report_fixture(db_session)

    response = client.post(
        f"/api/v1/admin/reports/{report.id}/resolve",
        headers=_headers(moderator),
        json={"action": "dismiss", "comment": "Нарушений нет"},
    )

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "dismissed"
    db_session.refresh(item)
    assert item.status == ItemStatus.available


def test_report_resolve_ban_user_blocks_owner(client, db_session):
    moderator, reporter, owner, item, message, report = _report_fixture(db_session, "message")

    response = client.post(
        f"/api/v1/admin/reports/{report.id}/resolve",
        headers=_headers(moderator),
        json={
            "action": "delete_message",
            "comment": "Повторное нарушение",
            "ban_user": True,
        },
    )

    assert response.status_code == 200, response.text
    db_session.refresh(owner)
    assert owner.status == UserStatus.blocked
    assert owner.ban_reason == "Повторное нарушение"


def test_report_resolve_rejects_action_target_mismatch(client, db_session):
    moderator, reporter, owner, item, message, report = _report_fixture(db_session, "message")

    response = client.post(
        f"/api/v1/admin/reports/{report.id}/resolve",
        headers=_headers(moderator),
        json={"action": "hide_item", "comment": "Не тот тип"},
    )

    assert response.status_code == 409, response.text
    assert db_session.get(Message, message.id) is not None


def test_report_resolve_rejects_repeat_missing_and_foreign_kind(client, db_session):
    moderator, reporter, owner, item, message, report = _report_fixture(db_session)
    client.post(
        f"/api/v1/admin/reports/{report.id}/resolve",
        headers=_headers(moderator),
        json={"action": "hide_item", "comment": "Скрыть"},
    )
    _, _, _, _, _, booking_dispute = _dispute_fixture(db_session)

    repeat = client.post(
        f"/api/v1/admin/reports/{report.id}/resolve",
        headers=_headers(moderator),
        json={"action": "dismiss", "comment": "Ещё раз"},
    )
    missing = client.post(
        "/api/v1/admin/reports/99999/resolve",
        headers=_headers(moderator),
        json={"action": "dismiss", "comment": "Нет"},
    )
    foreign = client.post(
        f"/api/v1/admin/reports/{booking_dispute.id}/resolve",
        headers=_headers(moderator),
        json={"action": "dismiss", "comment": "Чужой тип"},
    )

    assert repeat.status_code == 409, repeat.text
    assert missing.status_code == 404, missing.text
    assert foreign.status_code == 404, foreign.text
