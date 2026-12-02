"""UC-1: регистрация, вход и сброс пароля по email."""

from decimal import Decimal

from app.composition.container import get_email_sender
from app.core.exceptions import EmailDeliveryError
from app.main import app
from tests.factories import make_user

EMAIL = "user@example.com"
PASSWORD = "neighbor-password"


def _send_code(client, email=EMAIL, purpose="registration"):
    return client.post(
        "/api/v1/auth/email/send-code",
        json={"email": email, "purpose": purpose},
    )


def _register(client, email=EMAIL, password=PASSWORD):
    _send_code(client, email)
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "code": "1234", "password": password},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_send_email_verification_code(client, capsys):
    response = _send_code(client)

    assert response.status_code == 200, response.text
    assert response.json() == {"code_ttl_seconds": 300, "retry_after_seconds": 60}
    output = capsys.readouterr().out
    assert f"[stub-email] -> {EMAIL}" in output
    assert "1234" in output


def test_send_email_code_returns_503_on_delivery_failure(client):
    class FailingSender:
        def send(self, email, text):
            raise EmailDeliveryError("smtp down")

    app.dependency_overrides[get_email_sender] = lambda: FailingSender()

    response = _send_code(client)

    assert response.status_code == 503, response.text
    assert response.json()["error"]["code"] == "EMAIL_DELIVERY_FAILED"


def test_registration_with_verified_email_creates_account_and_wallet(client):
    _send_code(client, "User@Example.com")
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "User@Example.com",
            "code": "1234",
            "password": PASSWORD,
        },
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["access_token"]
    assert body["refresh_token"]
    assert body["is_new_user"] is True

    wallet = client.get(
        "/api/v1/wallet",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert wallet.status_code == 200, wallet.text
    assert Decimal(wallet.json()["total"]) == 0
    assert Decimal(wallet.json()["held"]) == 0
    assert Decimal(wallet.json()["available"]) == 0

    me = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me.status_code == 200, me.text
    assert me.json()["email"] == "user@example.com"


def test_registration_rejects_wrong_code(client):
    _send_code(client)

    response = client.post(
        "/api/v1/auth/register",
        json={"email": EMAIL, "code": "0000", "password": PASSWORD},
    )

    assert response.status_code == 400, response.text
    assert response.json()["error"]["code"] == "INVALID_CODE"


def test_registration_rejects_existing_email(client, db_session):
    db_session.add(make_user(email=EMAIL))
    db_session.commit()

    response = _send_code(client)
    assert response.status_code == 200, response.text
    response = client.post(
        "/api/v1/auth/register",
        json={"email": EMAIL, "code": "1234", "password": PASSWORD},
    )

    assert response.status_code == 409, response.text


def test_login_with_email_and_password(client):
    _register(client)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": EMAIL, "password": PASSWORD},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["access_token"]
    assert body["is_new_user"] is False


def test_login_rejects_wrong_password(client):
    _register(client)

    response = client.post(
        "/api/v1/auth/login",
        json={"email": EMAIL, "password": "wrong-password"},
    )

    assert response.status_code == 401, response.text
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_login_locks_after_five_failures(client):
    _register(client)

    for _ in range(4):
        response = client.post(
            "/api/v1/auth/login", json={"email": EMAIL, "password": "wrong-password"}
        )
        assert response.status_code == 401, response.text

    fifth = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": "wrong-password"})
    assert fifth.status_code == 429, fifth.text
    assert fifth.json()["error"]["code"] == "ACCOUNT_LOCKED"

    correct = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert correct.status_code == 429, correct.text


def test_password_reset_changes_password_and_revokes_refresh(client):
    tokens = _register(client)
    _send_code(client, purpose="password_reset")

    reset = client.post(
        "/api/v1/auth/password/reset",
        json={"email": EMAIL, "code": "1234", "new_password": "another-password"},
    )
    assert reset.status_code == 204, reset.text

    old = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert old.status_code == 401, old.text
    new = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": "another-password"})
    assert new.status_code == 200, new.text

    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert reused.status_code == 401, reused.text


def test_password_reset_with_unknown_email_returns_invalid_code(client):
    _send_code(client, "ghost@example.com", purpose="password_reset")

    response = client.post(
        "/api/v1/auth/password/reset",
        json={"email": "ghost@example.com", "code": "1234", "new_password": "another-password"},
    )

    assert response.status_code == 400, response.text
    assert response.json()["error"]["code"] == "INVALID_CODE"


def test_registration_code_cannot_reset_password(client):
    _register(client)
    _send_code(client, purpose="registration")

    response = client.post(
        "/api/v1/auth/password/reset",
        json={"email": EMAIL, "code": "1234", "new_password": "another-password"},
    )

    assert response.status_code == 400, response.text
    assert response.json()["error"]["code"] == "INVALID_CODE"


def test_change_password_revokes_refresh_tokens(client):
    tokens = _register(client)

    response = client.post(
        "/api/v1/auth/password/change",
        json={"current_password": PASSWORD, "new_password": "another-password"},
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert response.status_code == 204, response.text

    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert reused.status_code == 401, reused.text
    new = client.post("/api/v1/auth/login", json={"email": EMAIL, "password": "another-password"})
    assert new.status_code == 200, new.text


def test_refresh_rotates_token(client):
    tokens = _register(client)

    rotated = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert rotated.status_code == 200, rotated.text
    assert rotated.json()["refresh_token"] != tokens["refresh_token"]

    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert reused.status_code == 401, reused.text

    again = client.post(
        "/api/v1/auth/refresh", json={"refresh_token": rotated.json()["refresh_token"]}
    )
    assert again.status_code == 200, again.text


def test_logout_revokes_refresh_tokens(client):
    tokens = _register(client)

    logout = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert logout.status_code == 204, logout.text

    reused = client.post("/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert reused.status_code == 401, reused.text
