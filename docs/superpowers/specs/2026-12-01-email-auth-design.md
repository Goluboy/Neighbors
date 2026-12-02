# Email authentication

## Intent

Implement the approved email-authentication contract. The current backend sends phone OTPs and
logs users in with those codes; the target contract uses email verification and email/password
authentication.

## Goals

- Require a unique verified email for every account. Keep phone optional and non-authenticating.
- Support email-code registration, email/password login, email-code password reset, and authenticated
  password change.
- Support refresh-token rotation and logout; revoke refresh tokens on password reset or change.
- Configure SMTP delivery and retain a console stub for local development.
- Apply login lockout after 5 failed passwords for 15 minutes; reset the counter after successful
  login or password reset/change.
- Add an Alembic migration. The user confirmed the database has no existing accounts.
- Update backend guidance and active API/domain specifications to match runtime behavior.

## Non-goals

- OAuth, magic-link login, phone login, or a provider-specific email SDK.
- Rewriting completed historical design notes or unrelated notification delivery.
- Deleting phone contact data.

## Constraints

- Email is the only registration, login, and password-reset identifier.
- Email codes for registration and password reset must not be interchangeable.
- Keep code TTL (300 seconds), maximum code attempts (5), and resend cooldown (60 seconds).
- `purpose=registration|password_reset` selects the code flow.
- API contract: send-code 200, register 201, login 200, reset/change password 204, refresh 200,
  logout 204.
- Password length is 8–128 characters.
- Unknown email, invalid code, and expired code must not be distinguishable in password-reset
  responses: use 400 `INVALID_CODE`; return 204 only after a successful reset.
- Login lockout returns 429. A lockout expires after 15 minutes; the next attempt starts a new
  failure count.
- Revoke refresh tokens on logout, password reset, and password change. Existing access tokens
  remain valid until their 15-minute expiry.
- Return 503 on email transport failure. Do not retry automatically.
- Do not commit SMTP credentials. Local development defaults to the console sender.
- Existing user data is confirmed absent; migration may require an empty `users` table but must not
  drop unrelated tables or data.

## Approaches

- **Implement the complete email contract — selected.** Add purpose-scoped email OTPs, password
  registration/login/reset/change, refresh-token rotation/revocation, SMTP plus a console stub, and
  the required schema migration. This makes runtime match the approved OpenAPI contract.
- Swap phone for email in the current OTP login only. Smaller, but leaves registration, password
  login, reset, and change endpoints unimplemented.
- Use a provider-specific email SDK. Adds vendor coupling without a provider requirement.

## Implementation calls

- Validate email input, trim it, and normalize it to lowercase before lookup or storage.
- Hash passwords with Argon2 through `pwdlib`; validate email with Pydantic's email type.
- Key verification-code storage and cooldown by email and purpose.
- Add `email`, `email_verified_at`, `password_hash`, `password_updated_at`,
  `failed_login_attempts`, and `locked_until` to `User`. Make `phone` nullable and retain its
  uniqueness constraint when supplied.
- Persist only hashes of refresh tokens. Rotate a valid refresh token atomically; logout and
  password reset/change revoke active refresh tokens for the user.
- Add generic SMTP settings and a sender. Keep `EMAIL_PROVIDER=stub` as the local default; SMTP
  mode sends real mail when configured and surfaces transport errors.
- Return a generic response for password-reset code requests whether or not the email exists.
  Invalid, expired, or unknown-email reset codes return the same `400 INVALID_CODE`; successful
  resets return 204.
- Keep code `1234` in stub mode, matching the existing development flow.
- Add focused endpoint tests for registration, email/password login, lockout, password reset and
  change, refresh rotation/logout/revocation, code-purpose isolation, and resend limits. Update
  fixtures that create users directly.
- Update `backend/AGENTS.md`, `.env.example`, Docker Compose comments, auth routes, schemas,
  services, ports, adapters, repositories, models, migration, tests, `docs/API.md`,
  `docs/ARCHITECTURE.md`, and related OpenAPI response contracts.
