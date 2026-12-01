# Admin user ban

## Intent

Complete moderator user bans. Blocked users must see why access was denied.

## Goals

- Implement `POST /api/v1/admin/users/{id}/ban`.
- Persist the optional reason and include it in blocked-account `403` responses.
- Reject self-ban and bans against moderator accounts.
- Let repeated bans replace the stored reason.
- Clear the stored reason when a user is unbanned.

## Non-goals

- Implement report or dispute moderation.
- Add moderator tiers or change existing login behavior beyond the blocked response.
- Change the existing optional `reason` query parameter or unban response.

## Constraints

- Keep the existing API layers and error envelope conventions.
- Add an additive nullable text column; existing users have no ban reason.
- Add Alembic migration, focused endpoint tests, and update `docs/API.md`.
- Align the ban entry in `docs/openapi.yaml` with the backend route.
- Keep API route count at 48.

## Approaches

- Store reason on `User`, enforce target restrictions, and expose reason in the existing
  blocked-account response. Chosen: meets UC-9 and keeps the reason available after login denial.
- Set only blocked status. Rejected: does not meet the stated rule that users see the reason.
- Implement another stub. Rejected: current candidates need more policy or domain work.

## Decisions

- Ban accepts the existing optional `reason` query parameter.
- Success mirrors unban: `{ "id": <int>, "status": "blocked" }`.
- Ban is permanent; no duration parameter.
- Unknown user returns `404`; self-ban and moderator targets return `403`.
- Repeated ban updates the reason. Unban clears it.
- Empty reason remains allowed and keeps the current generic blocked message.

## Builder scope

Add the service behavior, persistence field and migration, blocked-response detail, and
focused tests for authorization, target rules, persistence, repeat ban, and unban.
