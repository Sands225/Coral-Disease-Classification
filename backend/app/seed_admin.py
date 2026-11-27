"""Script to seed the initial admin user.

Usage:
    cd backend
    python -m app.seed_admin
"""

import os
import sys
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def main() -> None:
    from app.core.config import settings
    from app.core.security import hash_password
    from app.db.database import Base, SessionLocal, engine
    import app.models  # noqa: F401 — register all ORM models

    # Ensure tables exist
    Base.metadata.create_all(bind=engine)

    admin_email = settings.ADMIN_EMAIL
    admin_password = settings.ADMIN_PASSWORD

    if not admin_email or not admin_password:
        logger.error(
            "ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment or .env file."
        )
        sys.exit(1)

    db = SessionLocal()
    try:
        from app.models.user import User

        existing = db.query(User).filter(User.email == admin_email).first()
        if existing:
            if existing.role != "admin":
                existing.role = "admin"
                db.commit()
                logger.info("Existing user '%s' promoted to admin.", admin_email)
            else:
                logger.info("Admin user '%s' already exists. Nothing to do.", admin_email)
            return

        admin_user = User(
            full_name="Administrator",
            email=admin_email,
            password_hash=hash_password(admin_password),
            role="admin",
        )
        db.add(admin_user)
        db.commit()
        logger.info("Admin user '%s' created successfully.", admin_email)
    except Exception as exc:
        db.rollback()
        logger.error("Failed to seed admin user: %s", exc)
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    main()
