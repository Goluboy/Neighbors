from datetime import datetime, timezone
from uuid import uuid4

from app.persistence.models import User


def make_user(**fields):
    fields.setdefault("email", f"{uuid4().hex}@example.com")
    fields.setdefault("email_verified_at", datetime.now(timezone.utc))
    fields.setdefault("password_hash", "fixture-password-hash")
    fields.setdefault("password_updated_at", datetime.now(timezone.utc))
    return User(**fields)
