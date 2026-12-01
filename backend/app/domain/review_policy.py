from datetime import datetime, timedelta, timezone

REVIEW_VISIBILITY_DELAY = timedelta(days=3)


def review_visibility_cutoff(now: datetime | None = None) -> datetime:
    return (now or datetime.now(timezone.utc)) - REVIEW_VISIBILITY_DELAY


def review_window_expired(returned_at: datetime, now: datetime | None = None) -> bool:
    if returned_at.tzinfo is None:
        returned_at = returned_at.replace(tzinfo=timezone.utc)
    return returned_at + REVIEW_VISIBILITY_DELAY <= (now or datetime.now(timezone.utc))
