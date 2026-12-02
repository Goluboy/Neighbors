"""Точка входа FastAPI. Сервис обмена вещами между соседями."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from app.api.error_handlers import register_exception_handlers
from app.api.v1.router import api_router
from app.core.config import settings

app = FastAPI(
    title="Neighbors — обмен вещами между соседями",
    version="0.1.0",
    description=(
        "MVP: каталог вещей ЖК, бронирование с залогом, чат, рейтинги, модерация.\n\n"
        "WebSocket `/api/v1/ws/bookings/{booking_id}/chat` не реализован. "
        "WebSocket-маршруты не отображаются в OpenAPI."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")
register_exception_handlers(app)


def generate_openapi():
    if app.openapi_schema:
        return app.openapi_schema

    schema = get_openapi(
        title=app.title, version=app.version, description=app.description, routes=app.routes
    )
    for path_item in schema["paths"].values():
        for method, operation in path_item.items():
            if method not in {"get", "post", "put", "patch", "delete", "options", "head"}:
                continue
            if operation.get("x-implementation-status") == "not_implemented":
                operation["summary"] = (
                    f"[Не реализован] {operation.get('summary') or method.upper()}"
                )

    app.openapi_schema = schema
    return schema


app.openapi = generate_openapi


@app.get("/health", tags=["system"])
def health_check():
    return {"status": "ok"}
