# Easy backend endpoints

Status: implemented

## Intent

Complete two small unfinished API operations using existing persistence. Keep the work bounded
and align runtime behavior with documented contracts.

## Goals

- `POST /api/v1/reports` validates the target, creates a pending content report, and returns
  `ReportOut` with status 201.
- `POST /api/v1/admin/categories` accepts JSON category data, requires moderator access, and
  returns the created category with status 201.
- Missing report targets return 404. Duplicate category slugs return 409.
- A pending report does not change target visibility. Visibility changes only through moderation.
- Keep category IDs as integers, matching the database and existing category routes.
- Add focused endpoint tests and update `Artifacts/UseCases.md`, `docs/API.md`, and
  `docs/openapi.yaml`.

## Non-goals

- Real SMS, payment, file-storage, or notification-settings integrations.
- Hiding reported targets before moderator action.
- Changes to public category response fields or unrelated routes.

## Constraints

- Preserve the `api -> services -> domain` dependency direction.
- Reuse existing repositories, schemas, and domain errors where possible.
- Do not add a migration or dependency.

## Approaches

- **Reports and admin category creation — selected.** Both complete existing stubs using current
  models and require no external services.
- **SMS and wallet stubs.** Their demo adapters already work locally; relabeling them would not
  implement a missing operation or add useful behavior.
- **Notification settings and file uploads.** These need new persistence or storage integration.

## Implementation calls

- Report creation validates item, message, and user targets; stores a pending `Dispute` without
  changing the target.
- Report response follows OpenAPI: 201 with the created report. This corrects the placeholder's
  202 response.
- Category creation uses documented JSON fields: `name`, `slug`, `description`, `icon_url`,
  `is_active`, and `sort_order`. Its admin response includes all category fields; public response
  schemas stay unchanged.
- Category response IDs use integers because that is the existing database/API representation.
- Update UC-10 wording to state that pending reports do not hide targets.
