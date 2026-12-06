import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api import admin, admin_catalog, auth, cart, catalog, contact, orders
from app.core.cache import close_redis, connect_redis, get_redis
from app.core.config import get_settings
from app.core.errors import validation_handler
from app.core.db import close_mongo, connect_mongo, get_db
from app.core.indexes import ensure_indexes
from app.seed import run_seed

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


log = logging.getLogger("startup")


def _production_warnings() -> None:
    s = get_settings()
    if not s.is_production:
        return
    weak = {"test@123", "admin", "password", "change-me", "admin123", "12345678"}
    if s.admin_password.lower() in weak or len(s.admin_password) < 10:
        log.warning("!!! ADMIN_PASSWORD is weak. Change it in the admin panel's database or .env before going live.")
    if "change-me" in s.jwt_secret or len(s.jwt_secret) < 32:
        log.warning("!!! JWT_SECRET is a default/short value. Generate a long random one.")
    if not s.mail_enabled:
        log.warning("!!! MAIL_PASSWORD is empty: sign-up codes and order emails cannot be sent in production.")
    if s.site_url.startswith("http://"):
        log.warning("!!! SITE_URL is not https. Login cookies are 'Secure' in production and need HTTPS.")
    if s.base_path.rstrip("/") and not s.site_url.rstrip("/").endswith(s.base_path.rstrip("/")):
        log.warning("!!! BASE_PATH is %s but SITE_URL (%s) does not end with it: links in emails will be wrong.",
                    s.base_path, s.site_url)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_mongo()
    await connect_redis()
    await ensure_indexes()
    await run_seed()
    _production_warnings()
    yield
    await close_redis()
    await close_mongo()


settings = get_settings()

app = FastAPI(
    title="Shiva Ganesh Karpuram API",
    version="0.1.0",
    lifespan=lifespan,
    # API docs only in development
    docs_url="/api/docs" if not settings.is_production else None,
    redoc_url=None,
    openapi_url="/api/openapi.json" if not settings.is_production else None,
)

app.add_exception_handler(RequestValidationError, validation_handler)

for r in (auth.router, catalog.router, cart.router, orders.router, contact.router, admin.router, admin_catalog.router):
    app.include_router(r, prefix="/api")


@app.get("/api/health", tags=["system"])
async def health():
    status = {"api": "ok", "mongo": "down", "redis": "down"}
    try:
        await get_db().command("ping")
        status["mongo"] = "ok"
    except Exception:
        pass
    try:
        await get_redis().ping()
        status["redis"] = "ok"
    except Exception:
        pass
    healthy = status["mongo"] == "ok" and status["redis"] == "ok"
    return JSONResponse(status, status_code=200 if healthy else 503)
