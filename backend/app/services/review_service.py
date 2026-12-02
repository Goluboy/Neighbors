from app.core.exceptions import ConflictError, NotFoundError
from app.domain.enums import BookingStatus
from app.domain.ports.repositories import BookingRepository, ReviewRepository
from app.domain.review_policy import review_visibility_cutoff, review_window_expired


class ReviewService:
    def __init__(
        self,
        *,
        uow,
        bookings: BookingRepository,
        reviews: ReviewRepository,
    ):
        self.uow = uow
        self.bookings = bookings
        self.reviews = reviews

    def create_review(self, booking_id: int, user_id: int, rating: int, comment: str | None):
        booking = self.bookings.get_for_update(booking_id)
        if booking is None or (booking.renter_id != user_id and booking.item.owner_id != user_id):
            raise NotFoundError("Бронь не найдена")
        if booking.status != BookingStatus.returned:
            raise ConflictError("Оценка доступна только после возврата вещи")

        cutoff = review_visibility_cutoff()
        self.reviews.publish_expired(cutoff, booking_id=booking_id)
        existing = self.reviews.list_for_booking(booking_id)
        if any(review.reviewer_id == user_id for review in existing):
            raise ConflictError("Оценка уже отправлена")

        reviewee_id = booking.item.owner_id if user_id == booking.renter_id else booking.renter_id
        review = self.reviews.add(
            dict(
                booking_id=booking_id,
                reviewer_id=user_id,
                reviewee_id=reviewee_id,
                rating=rating,
                comment=comment,
                is_visible=bool(existing) or review_window_expired(booking.updated_at),
            )
        )
        if existing:
            for prior_review in existing:
                prior_review.is_visible = True
        self.uow.commit()
        return review

    def list_reviews(self, booking_id: int, user_id: int):
        booking = self.bookings.get(booking_id)
        if booking is None or (booking.renter_id != user_id and booking.item.owner_id != user_id):
            raise NotFoundError("Бронь не найдена")
        if self.reviews.publish_expired(
            review_visibility_cutoff(),
            booking_id=booking_id,
        ):
            self.uow.commit()
        return [
            review
            for review in self.reviews.list_for_booking(booking_id)
            if review.reviewer_id == user_id or review.is_visible
        ]
