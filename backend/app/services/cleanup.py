import logging
import os
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.db.database import SessionLocal
from app.models.upload import Upload

logger = logging.getLogger(__name__)


def cleanup_old_drafts(db: Session | None = None) -> int:
    """Delete draft uploads older than 24 hours, including their image files.

    Args:
        db: Optional existing session; a new one is created if not provided.

    Returns:
        Number of uploads deleted.
    """
    close_session = db is None
    if db is None:
        db = SessionLocal()

    deleted_count = 0
    cutoff = datetime.now(tz=timezone.utc) - timedelta(hours=24)

    try:
        old_drafts = (
            db.query(Upload)
            .filter(Upload.status == "draft", Upload.created_at < cutoff)
            .all()
        )

        for upload in old_drafts:
            # Remove image file from disk
            if upload.image_path and os.path.exists(upload.image_path):
                try:
                    os.remove(upload.image_path)
                    logger.info("Deleted file: %s", upload.image_path)
                except OSError as exc:
                    logger.warning("Could not delete file %s: %s", upload.image_path, exc)

            db.delete(upload)
            deleted_count += 1

        db.commit()
        logger.info("Cleanup removed %d stale draft upload(s).", deleted_count)
    except Exception:
        db.rollback()
        logger.exception("Error during draft cleanup")
    finally:
        if close_session:
            db.close()

    return deleted_count
