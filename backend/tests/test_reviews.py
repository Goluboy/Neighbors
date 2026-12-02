from datetime import datetime, timedelta, timezone

from app.core.security import create_access_token
from app.domain.enums import BookingStatus, ItemStatus
from app.persistence.models import Booking, Category, Item, Review, User
from tests.factories import make_user


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def _booking(db_session, status=BookingStatus.returned, updated_at=None):
    owner = make_user(phone="+79990000841")
    renter = make_user(phone="+79990000842")
    db_session.add_all([owner, renter])
    db_session.flush()
    category = Category(name="Review tests", slug="review-tests")
    db_session.add(category)
    db_session.flush()
    item = Item(
        owner_id=owner.id,
        category_id=category.id,
        title="Review test item",
        deposit_amount=0,
        status=ItemStatus.rented if status == BookingStatus.rented else ItemStatus.available,
    )
    db_session.add(item)
    db_session.flush()
    booking = Booking(
        item_id=item.id,
        renter_id=renter.id,
        status=status,
        deposit_held_amount=0,
        updated_at=updated_at or datetime.now(timezone.utc),
    )
    db_session.add(booking)
    db_session.commit()
    return owner, renter, booking


def _pending_review(db_session, booking, reviewer, reviewee):
    review = Review(
        booking_id=booking.id,
        reviewer_id=reviewer.id,
        reviewee_id=reviewee.id,
        rating=4,
        comment="Pending",
        is_visible=False,
    )
    db_session.add(review)
    db_session.commit()
    return review


def test_booking_participant_can_submit_review_after_return(client, db_session):
    owner, renter, booking = _booking(db_session)

    response = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 5, "comment": "Everything went well"},
        headers=_headers(renter),
    )

    assert response.status_code == 201
    assert response.json()["booking_id"] == booking.id
    assert response.json()["reviewer_id"] == renter.id
    assert response.json()["reviewee_id"] == owner.id
    assert response.json()["rating"] == 5


def test_participants_only_see_their_own_pending_reviews(client, db_session):
    owner, renter, booking = _booking(db_session)
    review = _pending_review(db_session, booking, renter, owner)

    renter_response = client.get(
        f"/api/v1/bookings/{booking.id}/reviews",
        headers=_headers(renter),
    )
    owner_response = client.get(
        f"/api/v1/bookings/{booking.id}/reviews",
        headers=_headers(owner),
    )

    assert renter_response.status_code == 200
    assert [row["id"] for row in renter_response.json()] == [review.id]
    assert owner_response.status_code == 200
    assert owner_response.json() == []


def test_reciprocal_reviews_become_visible_to_both_participants(client, db_session):
    owner, renter, booking = _booking(db_session)

    renter_review = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 5},
        headers=_headers(renter),
    )
    owner_review = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 3},
        headers=_headers(owner),
    )

    renter_reviews = client.get(
        f"/api/v1/bookings/{booking.id}/reviews",
        headers=_headers(renter),
    )
    owner_reviews = client.get(
        f"/api/v1/bookings/{booking.id}/reviews",
        headers=_headers(owner),
    )

    assert renter_review.status_code == 201
    assert owner_review.status_code == 201
    assert len(renter_reviews.json()) == 2
    assert len(owner_reviews.json()) == 2
    assert all(review["is_visible"] for review in renter_reviews.json())
    assert all(review["is_visible"] for review in owner_reviews.json())


def test_review_becomes_visible_after_three_days_from_return(client, db_session):
    owner, renter, booking = _booking(
        db_session,
        updated_at=datetime.now(timezone.utc) - timedelta(days=4),
    )
    _pending_review(db_session, booking, renter, owner)

    reviews = client.get(
        f"/api/v1/bookings/{booking.id}/reviews",
        headers=_headers(owner),
    )
    profile = client.get(f"/api/v1/users/{owner.id}/public")

    assert reviews.status_code == 200
    assert reviews.json()[0]["is_visible"] is True
    assert profile.status_code == 200
    assert profile.json()["rating"] == 4
    assert profile.json()["reviews_count"] == 1


def test_only_booking_participants_can_submit_one_review_after_return(client, db_session):
    owner, renter, booking = _booking(db_session, status=BookingStatus.rented)
    outsider = make_user(phone="+79990000883")
    db_session.add(outsider)
    db_session.commit()

    outsider_response = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 5},
        headers=_headers(outsider),
    )
    early_response = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 5},
        headers=_headers(renter),
    )

    booking.status = BookingStatus.returned
    db_session.commit()
    first_response = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 5},
        headers=_headers(renter),
    )
    duplicate_response = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 4},
        headers=_headers(renter),
    )

    assert outsider_response.status_code == 404
    assert early_response.status_code == 409
    assert first_response.status_code == 201
    assert duplicate_response.status_code == 409


def test_late_review_is_accepted_and_published_immediately(client, db_session):
    owner, renter, booking = _booking(
        db_session,
        updated_at=datetime.now(timezone.utc) - timedelta(days=4),
    )

    response = client.post(
        f"/api/v1/bookings/{booking.id}/reviews",
        json={"rating": 5},
        headers=_headers(renter),
    )
    profile = client.get(f"/api/v1/users/{owner.id}/public")

    assert response.status_code == 201
    assert response.json()["is_visible"] is True
    assert profile.status_code == 200
    assert profile.json()["rating"] == 5
    assert profile.json()["reviews_count"] == 1


def test_review_comment_cannot_exceed_openapi_limit(client, db_session):
    user = make_user(phone="+79990000891")
    db_session.add(user)
    db_session.commit()

    response = client.post(
        "/api/v1/bookings/999/reviews",
        json={"rating": 5, "comment": "x" * 501},
        headers=_headers(user),
    )

    assert response.status_code == 422
