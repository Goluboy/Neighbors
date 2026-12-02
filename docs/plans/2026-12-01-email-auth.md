# Email authentication plan

1. Add failing auth API tests for registration, email/password login, lockout, password reset/change,
   code purpose, refresh rotation/logout, and session revocation.
2. Implement email validation and delivery, purpose-scoped code storage, password hashing, auth
   service/API, refresh-token persistence, user model/repositories, and Alembic migration.
3. Update fixtures, `.env.example`, backend guidance, API/architecture/OpenAPI docs, and Docker
   comments. Run focused tests, then backend tests, typecheck, layers, and pre-commit.
