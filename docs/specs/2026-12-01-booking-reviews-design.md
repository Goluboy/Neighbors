# Booking review endpoints

Status: implemented

## Intent

Finish the two existing review routes so both booking participants can rate each other after
return. Keep the slice small and use the existing Review model, API schemas, and repository.

## Goals

- `POST /api/v1/bookings/{booking_id}/reviews` accepts `ReviewCreate` and returns `ReviewOut`
  with status 201.
- `GET /api/v1/bookings/{booking_id}/reviews` returns a list of `ReviewOut`.
- Only booking participants can access these routes. Reviews can be submitted only after the
  booking reaches `returned`.
- Each participant can submit one review. A repeat submission returns a conflict; editing is
  out of scope.
- Authors can see their own pending review. The other participant sees it only after submitting
  their review or after the publication deadline.
- If only one participant reviews, publish that review three days after the booking is returned.
- A review submitted after that deadline is accepted and published immediately.
- Published reviews continue to drive profile rating summaries.

## Non-goals

- Public review feeds, pending-review lists, reminders, or background workers.
- Changes to booking transitions, other endpoints, or unrelated OpenAPI paths.

## Constraints

- Keep the `api -> services -> domain` dependency direction.
- Add focused endpoint tests for authorization, review submission, reciprocal visibility, and
  deadline visibility.
- Update `Artifacts/UseCases.md`, `docs/API.md`, and the review section of `docs/openapi.yaml`.

## Approaches

- **Review pair — selected.** Existing model, schemas, and repository make this the smallest
  coherent slice. It completes one user flow.
- **Reports pair.** Reuses the Dispute model, but requires target validation and target
  moderation behavior.
- **Notification settings pair.** Requires new persistence for settings.

## Implementation calls

- No dedicated return timestamp exists. Use the booking's update time after it enters `returned`
  as the deadline anchor.
- Apply the deadline lazily when review data or profile ratings are read; do not add a worker.
- Accept late reviews and publish them immediately, per the user's decision.
- Use existing domain errors and HTTP mappings for invalid state and non-participant access.
