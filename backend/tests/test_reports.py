from app.core.security import create_access_token
from app.domain.enums import DisputeKind, DisputeStatus, UserRole
from app.persistence.models import Dispute, User


def _headers(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def test_my_reports_only_returns_reporters_content_reports(client, db_session):
    reporter = User(phone="+79990000901")
    other_reporter = User(phone="+79990000902")
    target = User(phone="+79990000903")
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
    moderator = User(phone="+79990000911", role=UserRole.moderator)
    target = User(phone="+79990000912")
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
    user = User(phone="+79990000921")
    db_session.add(user)
    db_session.commit()

    response = client.get("/api/v1/admin/reports", headers=_headers(user))

    assert response.status_code == 403
