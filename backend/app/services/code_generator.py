from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.upload import Upload


def generate_upload_code(db: Session) -> str:
    """Generate the next unique BHD-XXX code (zero-padded to at least 3 digits).

    Uses the maximum existing numeric ID and BHD code suffix so deletions
    never cause duplicate code collisions.
    """
    max_id = db.query(func.max(Upload.id)).scalar() or 0
    max_code_num = 0
    for (code,) in db.query(Upload.code).all():
        if code and code.startswith("BHD-"):
            suffix = code[4:]
            if suffix.isdigit():
                max_code_num = max(max_code_num, int(suffix))
    next_num = max(max_id, max_code_num) + 1
    return f"BHD-{next_num:03d}"
