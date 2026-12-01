# Email authentication

## Intent

Replace phone-based authentication with verified email for registration, login, and password
recovery. Phone remains optional profile contact data, not an authentication identifier.

## Goals

- Require a unique email address for each account.
- Send verification and password-reset codes by email.
- Keep existing password rules, token responses, and code safety limits unless the API contract
  requires a field rename.
- Update active use-case, database, architecture, API map, and OpenAPI specifications consistently.

## Non-goals

- Implement email delivery, authentication behavior, or database migrations.
- Rewrite completed historical design notes.
- Remove optional phone contact data or change unrelated notifications.

## Constraints

- Email is the sole registration, login, and password-reset identifier.
- Phone cannot authorize an account or receive authentication codes.
- Preserve unrelated API behavior and response shapes.
- Existing runtime still implements phone authentication; this documentation-only change does not
  implement the new contract.

## Approaches

- **Email for all authentication — selected.** Replaces phone in registration, login, and password
  recovery. Keeps phone only as optional profile contact data.
- Email verification only. Keeps phone login and SMS password recovery; this leaves authentication
  split across channels.
- Email verification and recovery. Keeps phone login; this does not meet the selected scope.

## Implementation calls

- Update active source-of-truth specs: `Artifacts/UseCases.md`, `Artifacts/DB.mermaid`,
  `docs/ARCHITECTURE.md`, `docs/API.md`, and `docs/openapi.yaml`.
- Model a unique required email and its verification timestamp. Make phone optional and unrelated to
  authentication.
- Represent email-code delivery, verification, login, and password recovery in the API contract.
- Leave existing users' email backfill and verification policy for a separate implementation
  decision; no migration is included here.
