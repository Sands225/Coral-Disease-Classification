import csv
import io
import json
import math
import os
import zipfile
from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response, StreamingResponse
from PIL import Image
from sqlalchemy import func
from sqlalchemy.orm import Query as SAQuery, Session
from starlette.concurrency import run_in_threadpool

from app.core.deps import get_current_admin, get_db
from app.core.security import hash_password
from app.models.prediction import Prediction
from app.models.upload import Upload
from app.models.user import User
from app.schemas.upload import (
    AdminSummary,
    PaginatedUploadResponse,
    PredictionVerifyRequest,
    SiteTrendItem,
    SpatialOverviewResponse,
    SpatialPoint,
    UploadResponse,
)
from app.schemas.user import AdminResetUserPasswordRequest, UserResponse
from app.services.gradcam import gradcam_service
from app.services.storage import StorageService

_CLASS_NAME_TO_YOLO_ID = {
    "bleaching": 0,
    "dead": 1,
    "healthy": 2,
}

router = APIRouter(prefix="/admin", tags=["admin"])

storage = StorageService()


def _apply_admin_upload_filters(
    q: SAQuery,
    *,
    status_filter: str = "saved",
    predicted_class: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    user_id: Optional[int] = None,
    search: Optional[str] = None,
    site_name: Optional[str] = None,
) -> SAQuery:
    """Apply shared filtering criteria for admin upload listing and CSV export."""
    if status_filter != "all":
        q = q.filter(Upload.status == status_filter)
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
        q = q.filter(
            Upload.created_at
            >= datetime(date_from.year, date_from.month, date_from.day, tzinfo=timezone.utc)
        )
    if date_to:
        q = q.filter(
            Upload.created_at
            <= datetime(date_to.year, date_to.month, date_to.day, 23, 59, 59, tzinfo=timezone.utc)
        )
    if predicted_class:
        q = q.join(Prediction, Prediction.upload_id == Upload.id).filter(
            Prediction.predicted_class == predicted_class
        )
    return q


# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------

@router.get("/summary", response_model=AdminSummary)
def get_summary(
    status_filter: str = Query("saved", alias="status", pattern="^(saved|draft|all)$"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> AdminSummary:
    """Return aggregate statistics across uploads (saved uploads by default)."""
    base_q = db.query(Upload)
    if status_filter != "all":
        base_q = base_q.filter(Upload.status == status_filter)

    total = base_q.count()

    def _count_class(cls_name: str) -> int:
        q = base_q.join(Prediction, Prediction.upload_id == Upload.id).filter(
            Prediction.predicted_class == cls_name
        )
        return q.count()

    healthy = _count_class("healthy")
    bleaching = _count_class("bleaching")
    dead = _count_class("dead")

    avg_q = (
        db.query(func.avg(Prediction.confidence))
        .join(Upload, Upload.id == Prediction.upload_id)
        .filter(Prediction.predicted_class != "no_detection")
    )
    if status_filter != "all":
        avg_q = avg_q.filter(Upload.status == status_filter)
    avg_conf = avg_q.scalar() or 0.0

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

@router.get("/uploads", response_model=PaginatedUploadResponse)
def list_all_uploads(
    status_filter: str = Query("saved", alias="status", pattern="^(saved|draft|all)$"),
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
) -> PaginatedUploadResponse:
    """Return paginated uploads with optional filters (saved uploads by default)."""
    q = _apply_admin_upload_filters(
        db.query(Upload),
        status_filter=status_filter,
        predicted_class=predicted_class,
        date_from=date_from,
        date_to=date_to,
        user_id=user_id,
        search=search,
        site_name=site_name,
    )

    total = q.count()
    pages = max(1, math.ceil(total / size))

    sort_col = getattr(Upload, sort_by, Upload.created_at)
    if sort_dir == "desc":
        q = q.order_by(sort_col.desc())
    else:
        q = q.order_by(sort_col.asc())

    uploads = q.offset((page - 1) * size).limit(size).all()
    return PaginatedUploadResponse(
        items=[UploadResponse.model_validate(u) for u in uploads],
        total=total,
        page=page,
        size=size,
        pages=pages,
    )


@router.get("/spatial", response_model=SpatialOverviewResponse)
def get_spatial_overview(
    status_filter: str = Query("saved", alias="status", pattern="^(saved|draft|all)$"),
    predicted_class: Optional[str] = Query(None, alias="class"),
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    search: Optional[str] = None,
    site_name: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> SpatialOverviewResponse:
    """Return geo-tagged coral monitoring points and per-site health trends."""
    q = _apply_admin_upload_filters(
        db.query(Upload),
        status_filter=status_filter,
        predicted_class=predicted_class,
        date_from=date_from,
        date_to=date_to,
        search=search,
        site_name=site_name,
    )
    uploads = q.order_by(Upload.created_at.desc(), Upload.id.desc()).all()

    points: List[SpatialPoint] = []
    trend_acc: dict[str, dict] = {}

    for u in uploads:
        pred = u.predictions[0] if u.predictions else None
        effective_cls = (pred.verified_class or pred.predicted_class) if pred else None

        if u.latitude is not None and u.longitude is not None:
            points.append(
                SpatialPoint(
                    id=u.id,
                    code=u.code,
                    site_name=u.site_name,
                    location_name=u.location_name,
                    latitude=u.latitude,
                    longitude=u.longitude,
                    depth_m=u.depth_m,
                    predicted_class=pred.predicted_class if pred else None,
                    verified_class=pred.verified_class if pred else None,
                    confidence=pred.confidence if pred else None,
                    uploader_name=u.uploader_name,
                    created_at=u.created_at,
                )
            )

        site_key = (u.site_name or u.location_name or "Lokasi Umum").strip()
        bucket = trend_acc.setdefault(
            site_key,
            {
                "site_name": site_key,
                "total": 0,
                "count_healthy": 0,
                "count_bleaching": 0,
                "count_dead": 0,
                "count_no_detection": 0,
                "latest_at": u.created_at,
            },
        )
        bucket["total"] += 1
        if u.created_at > bucket["latest_at"]:
            bucket["latest_at"] = u.created_at
        if effective_cls == "healthy":
            bucket["count_healthy"] += 1
        elif effective_cls == "bleaching":
            bucket["count_bleaching"] += 1
        elif effective_cls == "dead":
            bucket["count_dead"] += 1
        else:
            bucket["count_no_detection"] += 1

    site_trends = [
        SiteTrendItem(
            **b,
            bleaching_rate=round(b["count_bleaching"] / max(b["total"], 1), 4),
        )
        for b in sorted(trend_acc.values(), key=lambda x: x["total"], reverse=True)
    ]
    return SpatialOverviewResponse(points=points, site_trends=site_trends)


@router.get("/uploads/{upload_id}/gradcam")
async def get_upload_gradcam(
    upload_id: int,
    target_class: Optional[str] = Query(None, pattern="^(bleaching|dead|healthy)$"),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> Response:
    """Generate an on-demand xAI Grad-CAM / activation overlay PNG for an upload."""
    upload = db.query(Upload).filter(Upload.id == upload_id).first()
    if not upload:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload not found")
    if not upload.image_path or not os.path.exists(upload.image_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image file not found on disk",
        )

    try:
        png_bytes, method = await run_in_threadpool(
            gradcam_service.generate_overlay,
            upload.image_path,
            target_class,
        )
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={
            "X-XAI-Method": method,
            "Cache-Control": "no-store",
        },
    )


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


@router.patch("/uploads/{upload_id}/verify", response_model=UploadResponse)
def verify_upload_prediction(
    upload_id: int,
    payload: PredictionVerifyRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
) -> UploadResponse:
    """Record expert/admin label verification or correction for active learning."""
    upload = db.query(Upload).filter(Upload.id == upload_id).first()
    if not upload:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload not found")
    if not upload.predictions:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No prediction found for this upload",
        )

    pred = upload.predictions[0]
    pred.verified_class = payload.verified_class
    pred.verified_by = current_admin.id
    pred.verified_at = datetime.now(timezone.utc)
    pred.verification_note = payload.verification_note.strip() if payload.verification_note else None
    db.commit()
    db.refresh(upload)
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
    status_filter: str = Query("saved", alias="status", pattern="^(saved|draft|all)$"),
    predicted_class: Optional[str] = Query(None, alias="class"),
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    user_id: Optional[int] = None,
    search: Optional[str] = None,
    site_name: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> StreamingResponse:
    """Stream filtered upload+prediction data as a CSV file."""
    q = _apply_admin_upload_filters(
        db.query(Upload),
        status_filter=status_filter,
        predicted_class=predicted_class,
        date_from=date_from,
        date_to=date_to,
        user_id=user_id,
        search=search,
        site_name=site_name,
    )
    uploads = q.order_by(Upload.created_at.asc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "code", "original_filename", "file_size", "status", "uploader_name",
        "site_name", "location_name", "latitude", "longitude",
        "depth_m", "captured_at", "predicted_class", "verified_class",
        "verification_note", "confidence",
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
            u.uploader_name or "",
            u.site_name or "",
            u.location_name or "",
            u.latitude or "",
            u.longitude or "",
            u.depth_m or "",
            u.captured_at.isoformat() if u.captured_at else "",
            pred.predicted_class if pred else "",
            pred.verified_class if pred and pred.verified_class else "",
            pred.verification_note if pred and pred.verification_note else "",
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


@router.get("/dataset/export")
def export_verified_yolo_dataset(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> StreamingResponse:
    """Export expert-verified uploads as a YOLO-formatted dataset ZIP for fine-tuning."""
    uploads = (
        db.query(Upload)
        .join(Prediction, Prediction.upload_id == Upload.id)
        .filter(Prediction.verified_class.isnot(None))
        .order_by(Upload.created_at.asc())
        .all()
    )
    if not uploads:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Belum ada data terverifikasi ahli untuk diekspor.",
        )

    zip_buffer = io.BytesIO()
    manifest_io = io.StringIO()
    manifest_writer = csv.writer(manifest_io)
    manifest_writer.writerow([
        "code",
        "image_file",
        "label_file",
        "predicted_class",
        "verified_class",
        "verification_note",
        "site_name",
        "latitude",
        "longitude",
        "depth_m",
    ])

    with zipfile.ZipFile(zip_buffer, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(
            "data.yaml",
            "path: .\n"
            "train: images\n"
            "val: images\n"
            "nc: 3\n"
            "names:\n"
            "  0: Bleached Coral\n"
            "  1: Dead Coral\n"
            "  2: Healthy Coral\n",
        )

        for u in uploads:
            pred = u.predictions[0]
            ext = os.path.splitext(u.image_path or u.original_filename or ".jpg")[1].lower() or ".jpg"
            img_arcname = f"images/{u.code}{ext}"
            lbl_arcname = f"labels/{u.code}.txt"

            img_w, img_h = u.width, u.height
            if u.image_path and os.path.exists(u.image_path):
                if not img_w or not img_h:
                    try:
                        with Image.open(u.image_path) as im:
                            img_w, img_h = im.size
                    except Exception:
                        pass
                zf.write(u.image_path, arcname=img_arcname)

            lines: List[str] = []
            if pred.verified_class != "no_detection" and img_w and img_h:
                try:
                    raw_boxes = json.loads(pred.raw_output or "[]")
                except Exception:
                    raw_boxes = []

                override_cls_id = (
                    _CLASS_NAME_TO_YOLO_ID.get(pred.verified_class)
                    if pred.verified_class != pred.predicted_class
                    else None
                )
                for box in raw_boxes:
                    xyxy = box.get("xyxy")
                    if not isinstance(xyxy, list) or len(xyxy) != 4:
                        continue
                    x1, y1, x2, y2 = xyxy
                    bw = max(0.0, min(1.0, (x2 - x1) / img_w))
                    bh = max(0.0, min(1.0, (y2 - y1) / img_h))
                    cx = max(0.0, min(1.0, ((x1 + x2) / 2.0) / img_w))
                    cy = max(0.0, min(1.0, ((y1 + y2) / 2.0) / img_h))

                    box_cls = int(box.get("cls", 0))
                    # Remap boxes matching the predicted dominant class when expert overrides it
                    if override_cls_id is not None and box.get("cls_name") == pred.predicted_class:
                        box_cls = override_cls_id
                    lines.append(f"{box_cls} {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")

            zf.writestr(lbl_arcname, "\n".join(lines) + ("\n" if lines else ""))
            manifest_writer.writerow([
                u.code,
                img_arcname,
                lbl_arcname,
                pred.predicted_class,
                pred.verified_class or "",
                pred.verification_note or "",
                u.site_name or "",
                u.latitude or "",
                u.longitude or "",
                u.depth_m or "",
            ])

        zf.writestr("manifest.csv", manifest_io.getvalue())

    zip_buffer.seek(0)
    return StreamingResponse(
        iter([zip_buffer.getvalue()]),
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=coral_bhd_verified_yolo.zip"},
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
