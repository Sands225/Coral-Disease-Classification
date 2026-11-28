from fastapi import APIRouter

router = APIRouter(prefix="/health", tags=["health"])


@router.get("")
def health_check() -> dict:
    """Return service liveness + model status."""
    # Import here to avoid circular imports at module load time
    from app.main import classifier  # noqa: PLC0415

    model_loaded = classifier is not None
    return {"status": "ok", "model_loaded": model_loaded}
