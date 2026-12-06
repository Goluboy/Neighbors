# Unimplemented endpoints: notification settings + admin resolves

Status: implemented

## Scope

Three `NotImplementedError` endpoints:

- `GET/PUT /api/v1/notifications/settings`
- `POST /api/v1/admin/disputes/{dispute_id}/resolve`
- `POST /api/v1/admin/reports/{report_id}/resolve`

## Facts (code read)

- No notification-settings persistence exists: no table, no user columns, no port, no service.
- OpenAPI `NotificationSettings`: `email_enabled`, `push_enabled`, `types` (map string->bool).
- `DisputeResolve` schema exists: `action` in `refund|charge|dismiss`, `comment`, `ban_user`.
  OpenAPI `DisputeResolution` requires `action` and `comment`.
- Report resolve route takes `action`/`comment` as query params today; OpenAPI
  `ReportResolveRequest` sends a JSON body with `action` in `hide_item|delete_message|dismiss`,
  `comment`, `ban_user`.
- `Dispute` model: `kind`, `booking_id`, `item_id`, `message_id`, `reported_user_id`,
  `status`, `resolution`, `moderator_id`, `resolved_at`.
- State machine today: `disputed -> returned` (comment says refund), `disputed -> cancelled`
  (comment says dismiss). No mapping for charge.
- Wallet: hold on create, release returns held amount to renter total. No charge-to-owner path.
- `AdminService.ban_user` forbids self-ban and moderator ban (403), stores `ban_reason`.
- Repository base has `get`, `add`, `delete`.

## Open decisions (question log)

Round 1 asked: see answers below.

### Round 1 answers

- Q1: separate `notification_settings` table + Alembic migration.
- Q2: full PUT replace, missing fields -> true, unknown `types` key -> 422, GET defaults all true.
- Q3: refund -> returned + release + resolved; dismiss -> cancelled + release + dismissed;
  charge -> cancelled + held amount moves to owner balance, renter gets `charge` transaction +
  resolved.
- Q4: reuse `AdminService.ban_user` rules; target resolved from dispute/report.
- Q5: hide_item -> item hidden, delete_message -> physical delete, dismiss -> no target change;
  resolved for hide/delete, dismissed for dismiss.
- Q6: notify parties on dispute resolve; notify reporter on report resolve; comment non-empty;
  missing/wrong kind -> 404; repeat resolve -> 409.
- Q7: JSON body `{action, comment, ban_user}` per openapi.

### Round 2 answers

- Q8: action/target mismatch -> 409.
- Q9: item in `booked`/`rented` becomes `available`; `hidden` stays hidden.
- Q10: `ban_user` allowed with any action; target is the author; moderator/self -> 403.

### Round 3 answer

- Q11: owner gets a `deposit` transaction on charge; renter gets `charge`.
