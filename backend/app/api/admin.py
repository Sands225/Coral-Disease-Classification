import csv
import io
from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.deps import get_current_admin, get_db
from app.core.security import hash_password
from app.models.prediction import Prediction
from app.models.upload import Upload
from app.models.user import User
from app.schemas.upload import AdminSummary, UploadResponse
from app.schemas.user import AdminResetUserPasswordRequest, UserResponse
from app.services.storage import StorageService

router = APIRouter(prefix="/admin", tags=["admin"])

storage = StorageService()


# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------

@router.get("/summary", response_model=AdminSummary)
def get_summary(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> AdminSummary:
    """Return aggregate statistics across all uploads."""
    total = db.query(Upload).count()
    healthy = (
        db.query(Upload)
        .join(Prediction, Prediction.upload_id == Upload.id)
        .filter(Prediction.predicted_class == "healthy")
        .count()
    )
    bleaching = (
        db.query(Upload)
        .join(Prediction, Prediction.upload_id == Upload.id)
        .filter(Prediction.predicted_class == "bleaching")
        .count()
    )
    dead = (
        db.query(Upload)
        .join(Prediction, Prediction.upload_id == Upload.id)
        .filter(Prediction.predicted_class == "dead")
        .count()
    )
    avg_conf = db.query(func.avg(Prediction.confidence)).scalar() or 0.0

    return AdminSummary(
        total_uploads=total,
        count_healthy=healthy,
        count_bleaching=bleaching,
        count_dead=dead,
        avg_confidence=round(float(avg_conf), 4),
    )


# ---------------------------------------------------------------------------
# Upload list with filters
# ---------------------------------------------------------------------------

@router.get("/uploads", response_model=List[UploadResponse])
def list_all_uploads(
    predicted_class: Optional[str] = Query(None, alias="class"),
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    user_id: Optional[int] = None,
    search: Optional[str] = None,
    site_name: Optional[str] = None,
    sort_by: str = Query("created_at", pattern="^(created_at|code|site_name)$"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> List[UploadResponse]:
    """Return all uploads with optional filters."""
    q = db.query(Upload)

    if user_id is not None:
        q = q.filter(Upload.user_id == user_id)
    if site_name:
        q = q.filter(Upload.site_name.ilike(f"%{site_name}%"))
    if search:
        q = q.filter(
            Upload.original_filename.ilike(f"%{search}%")
            | Upload.code.ilike(f"%{search}%")
            | Upload.site_name.ilike(f"%{search}%")
            | Upload.location_name.ilike(f"%{search}%")
        )
    if date_from:
        q = q.filter(Upload.created_at >= datetime(date_from.year, date_from.month, date_from.day, tzinfo=timezone.utc))
    if date_to:
        q = q.filter(Upload.created_at <= datetime(date_to.year, date_to.month, date_to.day, 23, 59, 59, tzinfo=timezone.utc))
    if predicted_class:
        q = q.join(Prediction, Prediction.upload_id == Upload.id).filter(
            Prediction.predicted_class == predicted_class
        )

    sort_col = getattr(Upload, sort_by, Upload.created_at)
    if sort_dir == "desc":
        q = q.order_by(sort_col.desc())
    else:
        q = q.order_by(sort_col.asc())

    uploads = q.offset((page - 1) * size).limit(size).all()
    return [UploadResponse.model_validate(u) for u in uploads]


@router.get("/uploads/{upload_id}", response_model=UploadResponse)
def get_upload_detail(
    upload_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> UploadResponse:
    upload = db.query(Upload).filter(Upload.id == upload_id).first()
    if not upload:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload not found")
    return UploadResponse.model_validate(upload)


@router.delete("/uploads/{upload_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_upload(
    upload_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> None:
    upload = db.query(Upload).filter(Upload.id == upload_id).first()
    if not upload:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload not found")
    storage.delete_file(upload.image_path)
    db.delete(upload)
    db.commit()


# ---------------------------------------------------------------------------
# CSV Export
# ---------------------------------------------------------------------------

@router.get("/export.csv")
def export_csv(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> StreamingResponse:
    """Stream all upload+prediction data as a CSV file."""
    uploads = (
        db.query(Upload)
        .order_by(Upload.created_at.asc())
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "code", "original_filename", "file_size", "status",
        "site_name", "location_name", "latitude", "longitude",
        "depth_m", "captured_at", "predicted_class", "confidence",
        "prob_bleaching", "prob_dead", "prob_healthy",
        "detection_count", "inference_ms", "created_at",
    ])

    for u in uploads:
        pred = u.predictions[0] if u.predictions else None
        writer.writerow([
            u.code,
            u.original_filename,
            u.file_size,
            u.status,
            u.site_name or "",
            u.location_name or "",
            u.latitude or "",
            u.longitude or "",
            u.depth_m or "",
            u.captured_at.isoformat() if u.captured_at else "",
            pred.predicted_class if pred else "",
            pred.confidence if pred else "",
            pred.prob_bleaching if pred else "",
            pred.prob_dead if pred else "",
            pred.prob_healthy if pred else "",
            pred.detection_count if pred else "",
            pred.inference_ms if pred else "",
            u.created_at.isoformat(),
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=coral_bhd_export.csv"},
    )


# ---------------------------------------------------------------------------
# User management (Admin reset user password)
# ---------------------------------------------------------------------------

@router.get("/users", response_model=List[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> List[UserResponse]:
    """List all registered field user accounts."""
    users = db.query(User).filter(User.role == "user").order_by(User.created_at.desc()).all()
    return [UserResponse.model_validate(u) for u in users]


@router.patch("/users/{user_id}/reset-password")
def admin_reset_user_password(
    user_id: int,
    payload: AdminResetUserPasswordRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> dict:
    """Allow admin to reset a field user's password."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pengguna tidak ditemukan.")
    if user.role != "user":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Hanya akun anggota (user) yang dapat direset dari menu ini.",
        )
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": f"Kata sandi untuk {user.email} berhasil direset."}
