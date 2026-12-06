from app.core.security import create_access_token
from app.persistence.models import NotificationSettings, User
from tests.factories import make_user

ALL_TYPES = {
    "new_booking": True,
    "booking_approved": True,
    "booking_rejected": True,
    "message": True,
    "return_reminder": True,
    "dispute_update": True,
}


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def test_settings_default_to_all_enabled(client, db_session):
    user = make_user(phone="+79990001001")
    db_session.add(user)
    db_session.commit()

    response = client.get("/api/v1/notifications/settings", headers=_headers(user))

    assert response.status_code == 200, response.text
    assert response.json() == {
        "email_enabled": True,
        "push_enabled": True,
        "types": ALL_TYPES,
    }


def test_settings_update_persists_and_fills_missing_fields(client, db_session):
    user = make_user(phone="+79990001002")
    db_session.add(user)
    db_session.commit()

    response = client.put(
        "/api/v1/notifications/settings",
        headers=_headers(user),
        json={"email_enabled": False, "types": {"message": False}},
    )

    assert response.status_code == 200, response.text
    assert response.json() == {
        "email_enabled": False,
        "push_enabled": True,
        "types": {**ALL_TYPES, "message": False},
    }
    stored = db_session.query(NotificationSettings).filter_by(user_id=user.id).one()
    assert stored.email_enabled is False
    assert stored.push_enabled is True
    assert stored.types == {**ALL_TYPES, "message": False}

    fetched = client.get("/api/v1/notifications/settings", headers=_headers(user))
    assert fetched.json() == response.json()


def test_settings_keep_users_isolated(client, db_session):
    first = make_user(phone="+79990001003")
    second = make_user(phone="+79990001004")
    db_session.add_all([first, second])
    db_session.commit()

    client.put(
        "/api/v1/notifications/settings",
        headers=_headers(first),
        json={"push_enabled": False},
    )

    response = client.get("/api/v1/notifications/settings", headers=_headers(second))

    assert response.json() == {
        "email_enabled": True,
        "push_enabled": True,
        "types": ALL_TYPES,
    }


def test_settings_reject_unknown_notification_type(client, db_session):
    user = make_user(phone="+79990001005")
    db_session.add(user)
    db_session.commit()

    response = client.put(
        "/api/v1/notifications/settings",
        headers=_headers(user),
        json={"types": {"unknown_event": False}},
    )

    assert response.status_code == 422, response.text
    assert db_session.query(NotificationSettings).filter_by(user_id=user.id).count() == 0


def test_settings_require_authentication(client):
    response = client.get("/api/v1/notifications/settings")

    assert response.status_code in (401, 403)
