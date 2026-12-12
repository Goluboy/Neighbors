# frontend/AGENTS.md — конвенции фронтенда

## Стек

- Vite + React 19 + TypeScript (strict). Пакетный менеджер — npm, Node 24.
- Роутинг: `react-router-dom` v7. Серверное состояние: TanStack Query v5.
- Стили: CSS Modules + CSS custom properties (дизайн-токены в `src/styles/tokens.css`). Tailwind не используется.
- Тесты: vitest + @testing-library/react (jsdom, globals).
- Внимание (WSL): репозиторий на `/mnt/c` (9p-ФС) — загрузка `jsdom` занимает >60 c и воркер vitest падает по таймауту. `npm run test` надёжно запускать с Linux-ФС (например, скопировать проект в `~/` или `$TMPDIR`); `typecheck` и `build` на `/mnt/c` работают.

## Команды

- `npm run dev` — dev-сервер с прокси `/api` и `/openapi.json` на `http://localhost:8000`.
- `npm run build` — typecheck + production-сборка.
- `npm run test` — тесты (однократно); `npm run test:watch` — watch-режим.
- `npm run typecheck` — только проверка типов.

## Контракт-first

- Истина API — `docs/API.md` и `docs/openapi.yaml` в корне репозитория, НЕ текущий код бэкенда. TS-типы пишем по контракту.
- Base URL API: `/api/v1` (в dev — через Vite-прокси; `VITE_API_BASE_URL` в `.env` переопределяет, см. `.env.example`).

## Ошибки и авторизация

- Ошибки API приходят с не-2xx статусом и телом `{ "error": { "code": string, "message": string } }` — парсим этот формат.
- Auth: Bearer JWT, access+refresh хранятся, refresh не используется. При 401: очистить токены и редирект на `/login` (простой relogin).
- Инвариант бэкенда: телефон и address_text чужого пользователя фронт никогда не показывает.

## Разработка

- TDD для логики (`src/api/`, `src/auth/`): тест сначала, потом код. Тесты лежат рядом с кодом.
- Коммиты делает только главный агент (Conventional Commits: subject EN, body RU).
- Дизайн-токены (цвета, отступы, радиусы, типографика) — в `src/styles/tokens.css`, источник — Figma Style Guide. Хардкод значений в компонентах не допускать.
