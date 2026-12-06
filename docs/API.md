# REST API v1 — карта эндпоинтов

Базовый URL: `/api/v1`. Auth: `Authorization: Bearer <access_token>`.
Ошибки: `{ "error": { "code": "...", "message": "..." } }`.

Auth-контракт: регистрация, вход и восстановление пароля по email. Телефон — необязательный
контакт и не используется для входа.

`POST /auth/email/send-code` отправляет код по email для `registration` или `password_reset`.
Код живёт 300 секунд, повторная отправка — не раньше 60 секунд; при сбое почтового транспорта
возвращается `503 EMAIL_DELIVERY_FAILED`.
`POST /auth/register` проверяет код и создаёт аккаунт с паролем (8–128 символов), возвращая токены
(`201`). Неверный код — `400 INVALID_CODE`, существующий email — `409`.
`POST /auth/login` принимает email и пароль; неверные данные — `401 INVALID_CREDENTIALS`.
Пять неверных паролей подряд блокируют вход на 15 минут и дают `429 ACCOUNT_LOCKED`.
`POST /auth/refresh` ротирует refresh-токен: старый токен становится недействительным.
`POST /auth/logout` требует access-токен и отзывает все refresh-токены пользователя (`204`).
`POST /auth/password/reset` меняет пароль по коду `password_reset` и отзывает refresh-токены;
неверный или истёкший код и неизвестный email одинаково отвечают `400 INVALID_CODE`.
`POST /auth/password/change` требует access-токен, проверяет текущий пароль и отзывает
refresh-токены; неверный текущий пароль — `400 INVALID_PASSWORD`.

| Группа | Эндпоинты | UC |
|---|---|---|
| auth | POST /auth/email/send-code, /auth/register, /auth/login, /auth/password/reset, /auth/password/change, /auth/refresh, /auth/logout | UC-1 |
| users | GET/PATCH /users/me, PUT /users/me/location, GET /users/me/history, GET /users/{id}/public | UC-2, UC-7 |
| categories | GET /categories, GET /categories/{slug} | — |
| items | POST /items, GET /items/{id}, /items/me, PATCH, DELETE, POST hide/show, POST/DELETE photos | UC-6 |
| catalog | GET /catalog?category_id&q&radius_km&mode=local\|city&availability&cursor | UC-3 |
| bookings | POST /bookings (атомарный холд), GET /bookings/me, GET/{id}; approve, reject, cancel, confirm-receipt, refuse-on-inspection, initiate-return, confirm-return, report-issue; POST/GET reviews | UC-3..5 |
| chat | GET/POST /bookings/{id}/messages, POST .../read, GET /chats/unread-count, WS /ws/bookings/{id}/chat | UC-4 |
| wallet | GET /wallet, POST /wallet/top-up (virtual simulation), GET /wallet/transactions | UC-7 |
| notifications | GET /notifications, POST /notifications/read, GET/PUT settings | UC-8 |
| reports | POST /reports, GET /reports/me | UC-10 |
| admin | GET /admin/disputes[/{id}], POST resolve; GET /admin/reports, POST /admin/reports/{id}/resolve; /admin/users/{id}/ban/unban; GET/POST /admin/categories | UC-9, UC-10 |

`POST /reports` accepts a report for an existing item, message, or user and returns the pending
report with `201`. A pending report does not change target visibility; missing targets return
`404`.
`GET /reports/me` returns only the authenticated user's content reports.
`GET /admin/reports` is moderator-only and filters content reports by optional `status`
and `target_type`.
`GET /admin/disputes/{id}` is moderator-only and returns booking dispute details, booking
participants, item and photos, plus chat messages ordered oldest first. Missing disputes and
content reports return `404`. The response omits phone numbers and private addresses.
`POST /admin/disputes/{id}/resolve` requires moderator access and a JSON body `action`
(`refund`, `charge`, `dismiss`), a non-empty `comment`, and optional `ban_user`.
`refund` returns the held deposit to the renter and moves the booking to `returned`;
`charge` moves the held deposit to the owner's balance and the booking to `cancelled`;
`dismiss` returns the deposit and cancels the booking. The dispute becomes `resolved`
for `refund`/`charge` and `dismissed` for `dismiss`. Both parties receive a notification.
`ban_user` blocks the reported user under the same rules as `POST /admin/users/{id}/ban`.
A missing or content report gives `404`; an already resolved dispute gives `409`.

`GET /notifications/settings` returns `email_enabled`, `push_enabled`, and a `types` map with
every notification type enabled by default. `PUT /notifications/settings` replaces the whole
document: omitted flags default to `true`, and an unknown key inside `types` returns `422`.
Settings apply to new events only.

`POST /admin/reports/{id}/resolve` requires moderator access and a JSON body `action`
(`hide_item`, `delete_message`, `dismiss`), a non-empty `comment`, and optional `ban_user`.
`hide_item` blocks an item from the catalog, `delete_message` removes the message, and
`dismiss` leaves the target unchanged. The report becomes `resolved` for the first two and
`dismissed` for `dismiss`. An action that does not match the report target returns `409`;
a missing or booking dispute gives `404`; an already resolved report gives `409`. The reporter
receives a notification without details about actions against the other user. `ban_user`
blocks the item owner, message sender, or reported user under the same rules as
`POST /admin/users/{id}/ban`.
`POST /wallet/top-up` adds a virtual deposit for a positive `amount` and returns the updated
wallet (`total`, `held`, `available`). It does not process real payments.

`GET /categories` возвращает только активные категории; несуществующий или неактивный slug
в `GET /categories/{slug}` отвечает `404`.
`POST /admin/categories` requires moderator access and accepts `name`, `slug`, optional
`description`, `icon_url`, `is_active`, and `sort_order`. It returns the created category with
`201`; a duplicate `slug` returns `409`.
`POST /admin/users/{id}/unban` requires moderator access, activates a blocked user, and returns
`{"id": <int>, "status": "active"}`. An unknown user returns `404`.
`POST /admin/users/{id}/ban` requires moderator access and accepts an optional `reason` query
parameter. It returns `{"id": <int>, "status": "blocked"}`; unknown users return `404`, while
self-ban and bans against moderator accounts return `403`. The reason is stored and shown in
blocked users' `403` responses. Repeated bans replace the reason; unban clears it.
`GET /items/me` требует авторизацию и возвращает массив объявлений текущего пользователя;
параметр `status` фильтрует результат. `GET /items/{id}` также требует авторизацию:
скрытое объявление доступно только владельцу, для остальных оно неотличимо от отсутствующего
и отвечает `404`.

`POST /items/{id}/photos` принимает multipart-поле `file` и необязательный `is_main`
(по умолчанию `false`) и возвращает `201` с `id`, `url`, `is_main`. Доступен только владельцу
вещи. Принимаются JPEG, PNG и WebP до 5 МБ; изображение поворачивается по EXIF и сжимается
до длинной стороны 1600 px (JPEG/WebP — quality 85, PNG — с оптимизацией). Неверный тип,
нечитаемый файл или превышение размера дают `422 INVALID_PHOTO`. Главным может быть только
одно фото: новый `is_main=true` снимает флаг с предыдущего. Карточка вещи отдаёт это фото
в `main_photo_url`.
`DELETE /items/{id}/photos/{photo_id}` доступен только владельцу и возвращает `204`, удаляя
запись и объект в хранилище. Удаление главного фото не назначает замену автоматически.
Неизвестное фото — `404`, чужая вещь — `403`.

Оценки по бронированию доступны только его участникам после возврата вещи. Каждая сторона может
оставить одну оценку: `POST /bookings/{id}/reviews` отвечает `201`, повторная отправка — `409`.
Автор сразу видит свою оценку; оценка другой стороны видна после взаимной оценки или через три
дня после возврата. Поздняя оценка принимается и сразу публикуется. `GET /bookings/{id}/reviews`
возвращает собственные и уже опубликованные оценки.

Полные схемы запросов/ответов — в Swagger UI (`/docs`) после запуска;
Pydantic-модели: `app/api/schemas.py`.
