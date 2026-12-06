# Item photo endpoints

Status: approved.

## Intent

Implement photo upload and deletion for item owners. Item cards need stored photos.

## Goals

- Accept multipart `file` and optional `is_main`; return `201` with `id`, `url`, `is_main`.
- Validate uploads at 5 MiB. Accept JPEG, PNG, and WebP only.
- Apply EXIF orientation. Resize to a 1600 px longest edge.
- Save JPEG and WebP at quality 85. Optimize PNG.
- Let at most one photo be main. `is_main` defaults to false. Deleting the main photo picks no replacement.
- Delete the database photo and its stored object when present.
- Require item ownership. Preserve integer IDs used by the current backend.
- Update `docs/API.md` and OpenAPI to match actual fields and integer IDs.

## Non-goals

- Implement notification settings or admin dispute/report resolution.
- Add photo ordering, a photo-count limit, or automatic main-photo replacement.
- Change unrelated API routes or IDs.

## Constraints

- Reuse `ItemPhoto`, `FileStoragePort`, and the existing 5 MiB validation.
- Use Pillow for decode, orientation, resize, and encoding.
- Keep `api -> services -> domain` layering.
- Add endpoint tests. Do not require S3 in tests.
- Test through `TestClient`, SQLite/UoW, and a fake `FileStoragePort`.
- Verify upload/delete, owner access, validation, main-photo changes, and item-card photo URL.

## Approaches

- **Item photo pair — selected.** Existing model and storage adapter support this slice.
- **Notification settings.** Needs new persistence and migration.
- **Admin resolutions.** Changes wallet, booking, content, and account state.

## Decisions

- User chose Pillow compression, supported formats, size, and quality above.
- User chose one main photo, no automatic replacement, and OpenAPI aligned to integer IDs.
- `Photo.sort_order` is omitted because storage has no such field.
- Missing items and photos use existing not-found errors. Non-owners use existing permission errors.

## Implementation calls

- Enforce single-main behavior while holding the item row lock.
- Use a fake storage adapter in endpoint tests.
- Keep storage failures visible. Clean up a stored object if database persistence fails.
