"""Публичный список категорий и получение категории по slug."""

from app.core.security import create_access_token
from app.domain.enums import UserRole
from app.persistence.models import Category, User
from tests.factories import make_user


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def test_list_categories_returns_only_active_in_sort_order(client, db_session):
    db_session.add_all(
        [
            Category(name="Уборка", slug="cleaning", is_active=True, sort_order=2),
            Category(name="Ремонт", slug="repair", is_active=True, sort_order=1),
            Category(name="Скрытая", slug="hidden", is_active=False, sort_order=0),
        ]
    )
    db_session.commit()

    response = client.get("/api/v1/categories")

    assert response.status_code == 200, response.text
    assert [category["slug"] for category in response.json()] == ["repair", "cleaning"]


def test_get_category_returns_active_category_without_auth(client, db_session):
    category = Category(name="Ремонт", slug="repair", is_active=True)
    db_session.add(category)
    db_session.commit()

    response = client.get("/api/v1/categories/repair")

    assert response.status_code == 200, response.text
    assert response.json()["id"] == category.id


def test_get_category_hides_inactive_and_unknown_categories(client, db_session):
    db_session.add(Category(name="Скрытая", slug="hidden", is_active=False))
    db_session.commit()

    for slug in ("hidden", "unknown"):
        response = client.get(f"/api/v1/categories/{slug}")

        assert response.status_code == 404, response.text
        assert response.json()["error"]["code"] == "NOT_FOUND"


def test_moderator_can_create_category(client, db_session):
    moderator = make_user(phone="+79990000951", role=UserRole.moderator)
    db_session.add(moderator)
    db_session.commit()

    response = client.post(
        "/api/v1/admin/categories",
        headers=_headers(moderator),
        json={
            "name": "Садоводство",
            "slug": "gardening",
            "description": "Инструменты для сада",
            "icon_url": "https://example.test/gardening.png",
            "is_active": False,
            "sort_order": 4,
        },
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["id"] > 0
    assert set(body) == {
        "id",
        "name",
        "slug",
        "description",
        "icon_url",
        "is_active",
        "sort_order",
    }
    assert body["name"] == "Садоводство"
    assert body["slug"] == "gardening"
    assert body["description"] == "Инструменты для сада"
    assert body["icon_url"] == "https://example.test/gardening.png"
    assert body["is_active"] is False
    assert body["sort_order"] == 4


def test_category_creation_rejects_duplicate_slug(client, db_session):
    moderator = make_user(phone="+79990000961", role=UserRole.moderator)
    db_session.add_all([moderator, Category(name="Ремонт", slug="repair")])
    db_session.commit()

    response = client.post(
        "/api/v1/admin/categories",
        headers=_headers(moderator),
        json={"name": "Починка", "slug": "repair"},
    )

    assert response.status_code == 409, response.text
    assert response.json()["error"]["code"] == "CONFLICT"


def test_category_creation_requires_moderator(client, db_session):
    user = make_user(phone="+79990000971")
    db_session.add(user)
    db_session.commit()

    response = client.post(
        "/api/v1/admin/categories",
        headers=_headers(user),
        json={"name": "Садоводство", "slug": "gardening"},
    )

    assert response.status_code == 403, response.text
