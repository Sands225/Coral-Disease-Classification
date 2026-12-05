import logging
import os
from contextlib import asynccontextmanager
from typing import AsyncGenerator, Optional

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.core.config import settings
from app.core.limiter import limiter

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Global classifier instance (set during lifespan)
# ---------------------------------------------------------------------------
classifier: Optional[object] = None  # type: CoralClassifier | None


# ---------------------------------------------------------------------------
# Lifespan: load model once at startup
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    global classifier

    # Ensure upload directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    # Attempt to load the YOLO model
    try:
        from app.services.classifier import CoralClassifier  # noqa: PLC0415

        classifier = CoralClassifier(settings.MODEL_PATH)
        logger.info("CoralClassifier loaded from '%s'.", settings.MODEL_PATH)
    except FileNotFoundError as exc:
        logger.warning(
            "Model not found — server will start without classification support. "
            "Detail: %s",
            exc,
        )
        classifier = None
    except Exception as exc:
        logger.error("Unexpected error loading model: %s", exc)
        classifier = None

    # Initialise DB tables (development convenience; use Alembic in production)
    try:
        from sqlalchemy import inspect, text  # noqa: PLC0415
        from app.db.database import Base, engine  # noqa: PLC0415
        import app.models  # noqa: F401, PLC0415 — register all ORM models

        Base.metadata.create_all(bind=engine)
        # Ensure verification columns exist on pre-existing dev SQLite databases
        inspector = inspect(engine)
        if inspector.has_table("predictions"):
            existing_cols = {c["name"] for c in inspector.get_columns("predictions")}
            missing_ddl = {
                "verified_class": "VARCHAR(50)",
                "verified_by": "INTEGER",
                "verified_at": "DATETIME",
                "verification_note": "TEXT",
            }
            with engine.begin() as conn:
                for col_name, col_type in missing_ddl.items():
                    if col_name not in existing_cols:
                        conn.execute(text(f"ALTER TABLE predictions ADD COLUMN {col_name} {col_type}"))
        logger.info("Database tables verified / created.")
    except Exception as exc:
        logger.error("DB initialisation error: %s", exc)

    yield  # --- app is running ---

    logger.info("Shutting down. Classifier released.")
    classifier = None


# ---------------------------------------------------------------------------
# App factory
# ---------------------------------------------------------------------------
def create_app() -> FastAPI:
    app = FastAPI(
        title="CoralLens API",
        description="Coral health classification API powered by YOLOv11.",
        version="1.0.0",
        lifespan=lifespan,
    )

    # Attach rate-limiter state
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Global exception handler
    @app.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "An unexpected error occurred."},
        )

    # Routers
    from app.api.auth import router as auth_router  # noqa: PLC0415
    from app.api.uploads import router as uploads_router  # noqa: PLC0415
    from app.api.admin import router as admin_router  # noqa: PLC0415
    from app.api.health import router as health_router  # noqa: PLC0415

    PREFIX = "/api/v1"
    app.include_router(auth_router, prefix=PREFIX)
    app.include_router(uploads_router, prefix=PREFIX)
    app.include_router(admin_router, prefix=PREFIX)
    app.include_router(health_router, prefix=PREFIX)

    return app


app = create_app()
