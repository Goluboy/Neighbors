from app.core.security import create_access_token
from app.domain.enums import BookingStatus, DisputeKind, DisputeStatus, ItemStatus, UserRole
from app.persistence.models import Booking, Category, Dispute, Item, ItemPhoto, Message, User
from tests.factories import make_user


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def test_my_reports_only_returns_reporters_content_reports(client, db_session):
    reporter = make_user(phone="+79990000901")
    other_reporter = make_user(phone="+79990000902")
    target = make_user(phone="+79990000903")
    db_session.add_all([reporter, other_reporter, target])
    db_session.flush()
    own_report = Dispute(
        kind=DisputeKind.content.value,
        reporter_id=reporter.id,
        reported_user_id=target.id,
        reason="Неприемлемое поведение",
    )
    db_session.add_all(
        [
            own_report,
            Dispute(
                kind=DisputeKind.content.value,
                reporter_id=other_reporter.id,
                reported_user_id=target.id,
                reason="Повторная жалоба от другого автора",
            ),
            Dispute(
                kind=DisputeKind.booking.value,
                reporter_id=reporter.id,
                reason="Спор по бронированию",
            ),
        ]
    )
    db_session.commit()

    response = client.get("/api/v1/reports/me", headers=_headers(reporter))

    assert response.status_code == 200
    assert response.json() == [
        {
            "id": own_report.id,
            "target_type": "user",
            "target_id": target.id,
            "reporter_id": reporter.id,
            "reason": "Неприемлемое поведение",
            "status": DisputeStatus.pending.value,
            "resolution": None,
            "created_at": own_report.created_at.isoformat(),
        }
    ]


def test_admin_report_list_filters_status_and_target_type(client, db_session):
    moderator = make_user(phone="+79990000911", role=UserRole.moderator)
    target = make_user(phone="+79990000912")
    db_session.add_all([moderator, target])
    db_session.flush()
    matching = Dispute(
        kind=DisputeKind.content.value,
        reporter_id=moderator.id,
        reported_user_id=target.id,
        reason="Нарушение правил сообщества",
    )
    db_session.add_all(
        [
            matching,
            Dispute(
                kind=DisputeKind.content.value,
                reporter_id=moderator.id,
                reported_user_id=target.id,
                reason="Уже рассмотренная жалоба",
                status=DisputeStatus.resolved.value,
            ),
            Dispute(
                kind=DisputeKind.booking.value,
                reporter_id=moderator.id,
                reason="Спор по бронированию",
            ),
        ]
    )
    db_session.commit()

    response = client.get(
        "/api/v1/admin/reports?status=pending&target_type=user",
        headers=_headers(moderator),
    )

    assert response.status_code == 200
    assert [report["id"] for report in response.json()] == [matching.id]
    assert response.json()[0]["target_type"] == "user"


def test_admin_report_list_rejects_non_moderators(client, db_session):
    user = make_user(phone="+79990000921")
    db_session.add(user)
    db_session.commit()

    response = client.get("/api/v1/admin/reports", headers=_headers(user))

    assert response.status_code == 403


def test_moderator_can_read_booking_dispute_context(client, db_session):
    moderator = make_user(phone="+79990000925", role=UserRole.moderator)
    owner = make_user(phone="+79990000926", name="Owner", address_text="Private address")
    renter = make_user(phone="+79990000927", name="Renter")
    category = Category(name="Инструменты", slug="tools")
    db_session.add_all([moderator, owner, renter, category])
    db_session.flush()
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Дрель",
        description="Ударная дрель",
        status=ItemStatus.rented,
    )
    db_session.add(item)
    db_session.flush()
    db_session.add(ItemPhoto(item_id=item.id, url="https://files.test/drill.jpg", is_main=True))
    booking = Booking(item_id=item.id, renter_id=renter.id, status=BookingStatus.disputed)
    db_session.add(booking)
    db_session.flush()
    dispute = Dispute(
        kind=DisputeKind.booking.value,
        booking_id=booking.id,
        reporter_id=owner.id,
        reason="Повреждён корпус",
    )
    db_session.add_all(
        [
            Message(booking_id=booking.id, sender_id=owner.id, content="Вещь повреждена"),
            Message(booking_id=booking.id, sender_id=renter.id, content="Готов обсудить"),
            dispute,
        ]
    )
    db_session.commit()

    response = client.get(
        f"/api/v1/admin/disputes/{dispute.id}",
        headers=_headers(moderator),
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["reason"] == "Повреждён корпус"
    assert body["booking"]["id"] == booking.id
    assert body["booking"]["item"]["title"] == "Дрель"
    assert body["booking"]["item"]["photos"][0]["url"] == "https://files.test/drill.jpg"
    assert body["booking"]["item"]["photos"][0]["is_main"] is True
    assert body["booking"]["renter"]["id"] == renter.id
    assert body["booking"]["owner"]["id"] == owner.id
    assert [message["content"] for message in body["chat_messages"]] == [
        "Вещь повреждена",
        "Готов обсудить",
    ]
    assert owner.phone not in str(body)
    assert owner.address_text not in str(body)


def test_dispute_context_is_moderator_only_and_hides_content_reports(client, db_session):
    moderator = make_user(phone="+79990000928", role=UserRole.moderator)
    reporter = make_user(phone="+79990000929")
    db_session.add_all([moderator, reporter])
    db_session.flush()
    report = Dispute(
        kind=DisputeKind.content.value,
        reporter_id=reporter.id,
        reported_user_id=moderator.id,
        reason="Нарушение правил сообщества",
    )
    db_session.add(report)
    db_session.commit()

    denied = client.get(
        f"/api/v1/admin/disputes/{report.id}",
        headers=_headers(reporter),
    )
    missing = client.get("/api/v1/admin/disputes/999", headers=_headers(moderator))
    content_report = client.get(
        f"/api/v1/admin/disputes/{report.id}",
        headers=_headers(moderator),
    )

    assert denied.status_code == 403
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "NOT_FOUND"
    assert content_report.status_code == 404


def test_user_can_create_report_for_existing_user(client, db_session):
    reporter = make_user(phone="+79990000931")
    target = make_user(phone="+79990000932")
    db_session.add_all([reporter, target])
    db_session.commit()

    response = client.post(
        "/api/v1/reports",
        headers=_headers(reporter),
        json={
            "target_type": "user",
            "target_id": target.id,
            "reason": "Нарушение правил сообщества",
        },
    )

    assert response.status_code == 201, response.text
    report = response.json()
    assert report["target_type"] == "user"
    assert report["target_id"] == target.id
    assert report["reporter_id"] == reporter.id
    assert report["reason"] == "Нарушение правил сообщества"
    assert report["status"] == "pending"

    mine = client.get("/api/v1/reports/me", headers=_headers(reporter))
    assert mine.status_code == 200
    assert mine.json() == [report]


def test_report_rejects_missing_target(client, db_session):
    reporter = make_user(phone="+79990000941")
    db_session.add(reporter)
    db_session.commit()

    response = client.post(
        "/api/v1/reports",
        headers=_headers(reporter),
        json={
            "target_type": "user",
            "target_id": 999,
            "reason": "Нарушение правил сообщества",
        },
    )

    assert response.status_code == 404, response.text
    assert response.json()["error"]["code"] == "NOT_FOUND"

    mine = client.get("/api/v1/reports/me", headers=_headers(reporter))
    assert mine.status_code == 200
    assert mine.json() == []


def test_reporting_item_does_not_hide_it(client, db_session):
    reporter = make_user(phone="+79990000942")
    owner = make_user(phone="+79990000943")
    category = Category(name="Ремонт", slug="repair")
    db_session.add_all([reporter, owner, category])
    db_session.flush()
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Дрель",
        status=ItemStatus.available,
    )
    db_session.add(item)
    db_session.commit()

    response = client.post(
        "/api/v1/reports",
        headers=_headers(reporter),
        json={
            "target_type": "item",
            "target_id": item.id,
            "reason": "Нарушение правил сообщества",
        },
    )
    visible = client.get(f"/api/v1/items/{item.id}", headers=_headers(reporter))

    assert response.status_code == 201, response.text
    assert visible.status_code == 200, visible.text
    assert visible.json()["status"] == "available"


def test_user_can_report_existing_message(client, db_session):
    reporter = make_user(phone="+79990000944")
    owner = make_user(phone="+79990000945")
    renter = make_user(phone="+79990000946")
    category = Category(name="Инструменты", slug="tools")
    db_session.add_all([reporter, owner, renter, category])
    db_session.flush()
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Лестница",
        status=ItemStatus.rented,
    )
    db_session.add(item)
    db_session.flush()
    booking = Booking(item_id=item.id, renter_id=renter.id, status=BookingStatus.rented)
    db_session.add(booking)
    db_session.flush()
    message = Message(booking_id=booking.id, sender_id=owner.id, content="Пишите позже")
    db_session.add(message)
    db_session.commit()

    response = client.post(
        "/api/v1/reports",
        headers=_headers(reporter),
        json={
            "target_type": "message",
            "target_id": message.id,
            "reason": "Нарушение правил сообщества",
        },
    )

    assert response.status_code == 201, response.text
    assert response.json()["target_type"] == "message"
    assert response.json()["target_id"] == message.id
