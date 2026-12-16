# Neighbors

Веб-сервис обмена вещами между соседями (ЖК / кампус): единая витрина предметов,
бронирование с залогом, внутренний чат, взаимные рейтинги, модерация споров.

## Артефакты проектирования
- [`Artifacts/UseCases.md`](Artifacts/UseCases.md) — спецификация UC-1…UC-10 + ER-диаграмма
- [`docs/API.md`](docs/API.md) — REST API (/api/v1, ~50 эндпоинтов)
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — стек и ключевые решения

## Структура каркаса
```
backend/                  # FastAPI (Python 3.13)
├── app/
│   ├── main.py           # точка входа, CORS, подключение роутеров
│   ├── core/             # config (Pydantic Settings), security (JWT), database
│   ├── api/
│   │   ├── deps.py       # get_current_user, require_moderator
│   │   └── v1/           # auth, users, categories, items, catalog,
│   │                     # bookings, chat(+WS), wallet, notifications,
│   │                     # reports, admin, router.py
│   ├── models/           # SQLAlchemy: все таблицы ER-диаграммы
│   ├── schemas/          # Pydantic request/response модели
│   ├── services/         # бизнес-логика (booking_service — эталонный пример)
│   └── utils/            # s3, sms (заглушки)
├── alembic/              # миграции
├── tests/                # pytest (sqlite-in-memory фикстуры)
├── docker-compose.yml    # PostgreSQL+PostGIS, Redis, SeaweedFS, API
└── Makefile              # run / migrate / upgrade / test / lint / typecheck / layers / up

frontend/                 # React 19 + Vite (SPA)
docs/                     # API.md, ARCHITECTURE.md
```

## Запуск всего проекта

Поднимает PostgreSQL+PostGIS, Redis, SeaweedFS, API и фронтенд одной командой из корня репозитория:

```bash
docker compose up --build -d
```

- Фронтенд: http://localhost:5173
- Swagger UI (API): http://localhost:8000/docs
- Healthcheck API: http://localhost:8000/health

> **Git Bash на Windows:** для путей внутри контейнера вида `/code` нужен `MSYS_NO_PATHCONV=1`,
> иначе MSYS перепишет путь под Windows:
> `MSYS_NO_PATHCONV=1 docker compose up --build -d` (и аналогично для `docker compose exec ...`).

### Первичная инициализация чистой БД

Выполняется один раз после первого запуска на пустом volume (в проекте пока нет базовой миграции
Alembic и начальных категорий):

```bash
docker compose exec api python -c "from app.core.database import Base, get_engine; import app.persistence.models; Base.metadata.create_all(get_engine())"
docker compose exec api python -m alembic stamp head
docker compose exec db psql -U postgres -d neighbors -c "INSERT INTO categories (name, slug, description, is_active, sort_order) VALUES ('Ремонт и инструменты', 'repair', NULL, true, 1), ('Уборка', 'cleaning', NULL, true, 2), ('Досуг и спорт', 'leisure', NULL, true, 3), ('Детские вещи', 'kids', NULL, true, 4) ON CONFLICT (slug) DO NOTHING;"
```

## Быстрый старт
```bash
cd backend
cp .env.example .env
make up                      # инфраструктура (нужен Docker)
pip install -r requirements.txt
make run                     # http://localhost:8000/docs — Swagger UI
make test                    # pytest
```

## Статус каркаса
- Все маршруты зарегистрированы (58 routes), OpenAPI генерируется, тесты проходят.
- Реализован эталонный вертикальный срез: `BookingService` (UC-3→4→5: холд залога,
  approve/reject, confirm-receipt, confirm-return/report-issue).
- Остальные обработчики — заглушки с `NotImplementedError` и TODO-комментариями,
  привязанными к номерам use cases.
