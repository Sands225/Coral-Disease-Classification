from sqlalchemy.orm import Session

from app.models.upload import Upload


def generate_upload_code(db: Session) -> str:
    """Generate the next BHD-XXX code (auto-increment, zero-padded to 3 digits).

    E.g. BHD-001, BHD-002, …, BHD-999, BHD-1000, …
    """
    # Count existing uploads to derive next number
    count = db.query(Upload).count()
    next_num = count + 1
    # Zero-pad to at least 3 digits; grows naturally beyond 999
    return f"BHD-{next_num:03d}"
