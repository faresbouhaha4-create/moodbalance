from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import assistant, auth, content, insights, me, sos, support, tracking
from app.core.config import get_settings
from app.core.logging import AccessLogMiddleware, SecurityHeadersMiddleware, configure_logging, scrub_sentry_event

API_PREFIX = "/api/v1"

DESCRIPTION = """
API du produit **MoodBalance** — application de bien-être mental pour les personnes
vivant avec un trouble du spectre bipolaire (types I et II, cyclothymie).

MoodBalance n'est **pas** un dispositif médical : aucune fonctionnalité ne pose de
diagnostic ni ne remplace un accompagnement professionnel.

Authentification : `Authorization: Bearer <access_token>` (voir `/auth/login`).
"""


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.debug)

    if settings.sentry_dsn:  # pragma: no cover
        import sentry_sdk

        sentry_sdk.init(
            dsn=settings.sentry_dsn,
            environment=settings.environment,
            send_default_pii=False,
            before_send=scrub_sentry_event,
            traces_sample_rate=0.1,
        )

    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description=DESCRIPTION,
        docs_url=None if settings.environment == "production" else "/docs",
        redoc_url=None if settings.environment == "production" else "/redoc",
        openapi_url=None if settings.environment == "production" else "/openapi.json",
    )
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(AccessLogMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    api = APIRouter(prefix=API_PREFIX)
    for router in (
        auth.router,
        me.router,
        tracking.mood,
        tracking.sleep,
        tracking.journal,
        insights.router,
        content.wellness,
        content.resources,
        content.reminders,
        content.safety,
        support.router,
        sos.router,
        sos.public,
        assistant.router,
        content.admin,
    ):
        api.include_router(router)
    app.include_router(api)

    @app.get("/health", tags=["ops"])
    def health() -> dict:
        from sqlalchemy import text

        from app.db.session import engine

        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ok", "environment": settings.environment}

    return app


app = create_app()
