# Plan: notification settings + admin resolves

## Slices (TDD, red -> green each)

1. Notification settings
   - Model `NotificationSettings` (user_id unique, email_enabled, push_enabled, types JSON).
   - Alembic migration `add_notification_settings`.
   - Port `NotificationSettingsRepository` + SQL adapter + UoW field.
   - `NotificationService.get_settings/update_settings`, schemas, GET/PUT routes.
   - Tests: defaults, persist, unknown type -> 422, auth required.
2. Dispute resolve
   - `AdminService.resolve_dispute`: kind/status guards, state-machine transitions,
     refund/dismiss release, charge transfer (renter `charge`, owner `deposit`),
     item availability, ban, notifications, resolution fields, commit.
   - `DisputeOut` schema, route uses body `DisputeResolve`.
   - Tests: refund, charge, dismiss, repeat 409, missing 404, non-moderator 403, ban.
3. Report resolve
   - `AdminService.resolve_report`: guards, action/target match -> 409,
     hide/delete/dismiss, ban author, notify reporter, resolution fields.
   - `ReportResolve` body schema, route response `ReportOut`, wire items/messages repos.
   - Tests: hide, delete, dismiss, mismatch 409, repeat 409, ban owner.
4. Docs + checks
   - `docs/API.md`, design note, path count stays 53.
   - `make test`, `make typecheck`, `make layers`, `pre-commit run --all-files`.

## Result

All slices green: 90 tests, mypy, layers, pre-commit, 53 paths.
