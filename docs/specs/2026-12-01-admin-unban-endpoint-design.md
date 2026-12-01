# Admin unban endpoint

## intent
Let moderator activate blocked user through existing admin API.

## approach
Add `AdminService.unban_user(user_id)`. It gets user, raises `NotFoundError` for unknown id,
sets `UserStatus.active`, commits, and returns user.

Add `users` port to `AdminService` and wire existing `uow.users` through deps.
Route becomes normal `200` JSON response with no implementation-status marker.

## goal
- Moderator receives `200` and active user body.
- Unknown user receives existing `404` contract.
- Non-moderator receives existing `403` contract.

## non-goals
- Ban endpoint.
- Ban reason persistence.
- Notifications or background work.
