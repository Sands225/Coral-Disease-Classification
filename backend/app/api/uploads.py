from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db, require_owner_or_admin
from app.models.prediction import Prediction
from app.models.upload import Upload
from app.models.user import User
from app.schemas.upload import UploadListItem, UploadResponse, UploadSaveRequest
from app.services.cleanup import cleanup_old_drafts
from app.services.code_generator import generate_upload_code
from app.services.storage import StorageService

router = APIRouter(prefix="/uploads", tags=["uploads"])

storage = StorageService()


def _get_classifier():
    """Lazy import to avoid circular dependency at module load."""
    from app.main import classifier  # noqa: PLC0415
    return classifier


# ---------------------------------------------------------------------------
# Analyze (upload + inference)
# ---------------------------------------------------------------------------

@router.post("/analyze", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def analyze(
    background_tasks: BackgroundTasks,
    file: UploadFile,
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    location_name: Optional[str] = Form(None),
    site_name: Optional[str] = Form(None),
    depth_m: Optional[float] = Form(None),
    captured_at: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UploadResponse:
    """Validate, store, and classify a coral image. Returns full prediction result."""
    classifier = _get_classifier()
    if classifier is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Model is not loaded. Please place yolo11s_marjan_best.onnx in backend/models/ "
                "and restart the server."
            ),
        )

    # 1. Generate a placeholder DB row to get an ID for the filename
    code = generate_upload_code(db)

    # 2. Save file (validation happens inside)
    image_path, original_filename, file_size, width, height = await storage.save_file(
        file, upload_id=0  # will update after commit
    )

    # 3. Parse captured_at
    parsed_captured_at: Optional[datetime] = None
    if captured_at:
        try:
            parsed_captured_at = datetime.fromisoformat(captured_at)
            if parsed_captured_at.tzinfo is None:
                parsed_captured_at = parsed_captured_at.replace(tzinfo=timezone.utc)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid captured_at format. Use ISO 8601.",
            )

    # 4. Create Upload record
    upload = Upload(
        code=code,
        user_id=current_user.id,
        image_path=image_path,
        original_filename=original_filename,
        file_size=file_size,
        width=width,
        height=height,
        latitude=latitude,
        longitude=longitude,
        location_name=location_name,
        site_name=site_name,
        depth_m=depth_m,
        captured_at=parsed_captured_at,
        status="draft",
    )
    db.add(upload)
    db.commit()
    db.refresh(upload)

    # 5. Run inference
    try:
        result = classifier.predict(image_path)
    except Exception as exc:
        # Roll back and clean up file
        db.delete(upload)
        db.commit()
        storage.delete_file(image_path)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference failed: {exc}",
        ) from exc

    # 6. Save Prediction
    prediction = Prediction(
        upload_id=upload.id,
        model_version=classifier.model_version,
        predicted_class=result["predicted_class"],
        confidence=result["confidence"],
        prob_bleaching=result["prob_bleaching"],
        prob_dead=result["prob_dead"],
        prob_healthy=result["prob_healthy"],
        inference_ms=result["inference_ms"],
        detection_count=result["detection_count"],
        raw_output=result["raw_output"],
    )
    db.add(prediction)
    db.commit()
    db.refresh(upload)

    # 7. Schedule background cleanup of old drafts
    background_tasks.add_task(cleanup_old_drafts)

    return UploadResponse.model_validate(upload)


# ---------------------------------------------------------------------------
# Save draft → saved
# ---------------------------------------------------------------------------

@router.patch("/{upload_id}/save", response_model=UploadResponse)
def save_upload(
    upload_id: int,
    payload: UploadSaveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UploadResponse:
    """Mark a draft upload as saved and optionally update metadata."""
    upload: Upload = require_owner_or_admin.__wrapped__ if False else None  # type: ignore
    # Re-use the dependency manually
    upload = db.query(Upload).filter(Upload.id == upload_id).first()
    if upload is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload not found")
    if current_user.role != "admin" and upload.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    upload.status = "saved"
    if payload.captured_at is not None:
        capture = payload.captured_at
        if capture.tzinfo is None:
            capture = capture.replace(tzinfo=timezone.utc)
        upload.captured_at = capture
    if payload.site_name is not None:
        upload.site_name = payload.site_name
    if payload.location_name is not None:
        upload.location_name = payload.location_name
    if payload.latitude is not None:
        upload.latitude = payload.latitude
    if payload.longitude is not None:
        upload.longitude = payload.longitude
    if payload.depth_m is not None:
        upload.depth_m = payload.depth_m

    db.commit()
    db.refresh(upload)
    return UploadResponse.model_validate(upload)


# ---------------------------------------------------------------------------
# My uploads (paginated)
# ---------------------------------------------------------------------------

@router.get("/me", response_model=List[UploadListItem])
def my_uploads(
    page: int = 1,
    size: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[UploadListItem]:
    """Return the authenticated user's uploads in reverse chronological order."""
    uploads = (
        db.query(Upload)
        .filter(Upload.user_id == current_user.id)
        .order_by(Upload.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
        .all()
    )

    items: List[UploadListItem] = []
    for u in uploads:
        pred = u.predictions[0] if u.predictions else None
        items.append(
            UploadListItem(
                id=u.id,
                code=u.code,
                original_filename=u.original_filename,
                file_size=u.file_size,
                status=u.status,
                created_at=u.created_at,
                site_name=u.site_name,
                location_name=u.location_name,
                predicted_class=pred.predicted_class if pred else None,
                confidence=pred.confidence if pred else None,
            )
        )
    return items


# ---------------------------------------------------------------------------
# Detail
# ---------------------------------------------------------------------------

@router.get("/{upload_id}", response_model=UploadResponse)
def get_upload(
    upload_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UploadResponse:
    """Return full upload detail (owner or admin only)."""
    upload = db.query(Upload).filter(Upload.id == upload_id).first()
    if upload is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload not found")
    if current_user.role != "admin" and upload.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return UploadResponse.model_validate(upload)


# ---------------------------------------------------------------------------
# Serve image
# ---------------------------------------------------------------------------

@router.get("/{upload_id}/image")
def get_image(
    upload_id: int,
    token: Optional[str] = None,
    request: Request = None,  # type: ignore
    db: Session = Depends(get_db),
) -> FileResponse:
    """Stream the original uploaded image (owner or admin only)."""
    from jose import JWTError
    from app.core.security import decode_token

    raw_token = token
    if not raw_token and request is not None:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            raw_token = auth_header[7:]
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    try:
        payload = decode_token(raw_token)
        user_id_str = payload.get("sub")
        user_id = int(user_id_str)
    except (JWTError, TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    current_user = db.query(User).filter(User.id == user_id).first()
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    upload = db.query(Upload).filter(Upload.id == upload_id).first()
    if upload is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload not found")
    if current_user.role != "admin" and upload.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    import os
    if not os.path.exists(upload.image_path):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image file not found on disk")
    return FileResponse(upload.image_path, media_type="image/jpeg")
