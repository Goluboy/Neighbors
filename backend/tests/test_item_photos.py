import io
from pathlib import Path

from PIL import Image

from app.composition.container import get_file_storage
from app.core.security import create_access_token
from app.domain.enums import ItemStatus
from app.domain.ports.repositories import FileStoragePort
from app.main import app
from app.persistence.models import Category, Item, User
from tests.factories import make_user


class FakeStorage(FileStoragePort):
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.deleted: list[str] = []

    def upload(self, key: str, data: bytes, content_type: str) -> str:
        self.objects[key] = data
        return f"https://files.test/{key}"

    def delete(self, key: str) -> None:
        self.deleted.append(key)
        self.objects.pop(key, None)


def _image_bytes(size: tuple[int, int] = (2400, 1200), fmt: str = "JPEG") -> bytes:
    buf = io.BytesIO()
    mode = "RGB" if fmt == "JPEG" else "RGBA"
    Image.new(mode, size, "red").save(buf, format=fmt)
    return buf.getvalue()


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def _item(db, owner: User) -> Item:
    category = Category(name="Ремонт", slug="repair")
    db.add(category)
    db.commit()
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Дрель",
        description="Аккумуляторная",
        deposit_amount="0",
        status=ItemStatus.available,
    )
    db.add(item)
    db.commit()
    return item


def _owner(db) -> User:
    owner = make_user(phone="+79990000401")
    db.add(owner)
    db.commit()
    return owner


def _upload(client, storage: FakeStorage, item: Item, user: User, **kwargs):
    app.dependency_overrides[get_file_storage] = lambda: storage
    files = kwargs.pop(
        "files",
        {"file": ("photo.jpg", _image_bytes(), "image/jpeg")},
    )
    return client.post(
        f"/api/v1/items/{item.id}/photos",
        files=files,
        data=kwargs,
        headers=_headers(user),
    )


def test_owner_uploads_main_photo_and_card_exposes_it(client, db_session):
    owner = _owner(db_session)
    item = _item(db_session, owner)
    storage = FakeStorage()

    response = _upload(client, storage, item, owner, is_main="true")

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["is_main"] is True
    assert body["url"].startswith(f"https://files.test/items/{item.id}/")
    key = next(iter(storage.objects))
    with Image.open(io.BytesIO(storage.objects[key])) as stored:
        assert stored.format == "JPEG"
        assert max(stored.size) <= 1600

    card = client.get(f"/api/v1/items/{item.id}", headers=_headers(owner))
    assert card.status_code == 200, card.text
    assert card.json()["main_photo_url"] == body["url"]


def test_new_main_photo_replaces_previous_one(client, db_session):
    owner = _owner(db_session)
    item = _item(db_session, owner)
    storage = FakeStorage()

    first = _upload(client, storage, item, owner, is_main="true")
    second = _upload(
        client,
        storage,
        item,
        owner,
        is_main="true",
        files={"file": ("photo.png", _image_bytes(fmt="PNG"), "image/png")},
    )

    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text
    card = client.get(f"/api/v1/items/{item.id}", headers=_headers(owner))
    assert card.json()["main_photo_url"] == second.json()["url"]


def test_webp_photo_is_accepted_and_reencoded(client, db_session):
    owner = _owner(db_session)
    item = _item(db_session, owner)
    storage = FakeStorage()

    response = _upload(
        client,
        storage,
        item,
        owner,
        files={"file": ("photo.webp", _image_bytes(fmt="WEBP"), "image/webp")},
    )

    assert response.status_code == 201, response.text
    stored = Image.open(io.BytesIO(next(iter(storage.objects.values()))))
    assert stored.format == "WEBP"
    assert max(stored.size) <= 1600


def test_upload_photo_requires_item_owner(client, db_session):
    owner = _owner(db_session)
    stranger = make_user(phone="+79990000402")
    db_session.add(stranger)
    db_session.commit()
    item = _item(db_session, owner)

    response = _upload(client, FakeStorage(), item, stranger)

    assert response.status_code == 403, response.text
    assert response.json()["error"]["code"] == "PERMISSION_DENIED"


def test_upload_photo_rejects_unknown_item(client, db_session):
    owner = _owner(db_session)

    response = _upload(client, FakeStorage(), Item(id=999), owner)

    assert response.status_code == 404, response.text


def test_upload_photo_rejects_non_image_and_oversized_files(client, db_session):
    owner = _owner(db_session)
    item = _item(db_session, owner)
    storage = FakeStorage()

    text = _upload(
        client,
        storage,
        item,
        owner,
        files={"file": ("note.txt", b"hello", "text/plain")},
    )
    oversized = _upload(
        client,
        storage,
        item,
        owner,
        files={"file": ("big.jpg", b"x" * (5 * 1024 * 1024 + 1), "image/jpeg")},
    )
    broken = _upload(
        client,
        storage,
        item,
        owner,
        files={"file": ("broken.jpg", b"not an image", "image/jpeg")},
    )

    assert text.status_code == 422, text.text
    assert oversized.status_code == 422, oversized.text
    assert broken.status_code == 422, broken.text
    assert all(r.json()["error"]["code"] == "INVALID_PHOTO" for r in (text, oversized, broken))
    assert storage.objects == {}


def test_owner_deletes_photo_and_stored_object(client, db_session):
    owner = _owner(db_session)
    item = _item(db_session, owner)
    storage = FakeStorage()
    uploaded = _upload(client, storage, item, owner, is_main="true").json()

    response = client.delete(
        f"/api/v1/items/{item.id}/photos/{uploaded['id']}",
        headers=_headers(owner),
    )

    assert response.status_code == 204, response.text
    key = next(k for k in storage.deleted if k.startswith(f"items/{item.id}/"))
    assert Path(key).parent.as_posix() == f"items/{item.id}"
    card = client.get(f"/api/v1/items/{item.id}", headers=_headers(owner))
    assert card.json()["main_photo_url"] is None


def test_delete_photo_rejects_missing_photo_and_strangers(client, db_session):
    owner = _owner(db_session)
    stranger = make_user(phone="+79990000403")
    db_session.add(stranger)
    db_session.commit()
    item = _item(db_session, owner)
    storage = FakeStorage()
    uploaded = _upload(client, storage, item, owner).json()

    missing = client.delete(
        f"/api/v1/items/{item.id}/photos/999999",
        headers=_headers(owner),
    )
    stranger_response = client.delete(
        f"/api/v1/items/{item.id}/photos/{uploaded['id']}",
        headers=_headers(stranger),
    )

    assert missing.status_code == 404, missing.text
    assert stranger_response.status_code == 403, stranger_response.text
    assert storage.deleted == []
