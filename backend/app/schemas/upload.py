from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class PredictionResponse(BaseModel):
    id: int
    upload_id: int
    model_version: str
    predicted_class: str
    confidence: float
    prob_bleaching: float
    prob_dead: float
    prob_healthy: float
    inference_ms: float
    detection_count: int
    raw_output: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class UploadResponse(BaseModel):
    id: int
    code: str
    user_id: int
    image_path: str
    original_filename: str
    file_size: int
    width: Optional[int] = None
    height: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_name: Optional[str] = None
    site_name: Optional[str] = None
    depth_m: Optional[float] = None
    captured_at: Optional[datetime] = None
    status: str
    created_at: datetime
    uploader_name: Optional[str] = None
    predictions: List[PredictionResponse] = []

    model_config = {"from_attributes": True}


class UploadListItem(BaseModel):
    """Lightweight card-view item for list endpoints."""
    id: int
    code: str
    original_filename: str
    file_size: int
    status: str
    created_at: datetime
    site_name: Optional[str] = None
    location_name: Optional[str] = None
    # Latest prediction summary
    predicted_class: Optional[str] = None
    confidence: Optional[float] = None

    model_config = {"from_attributes": True}


class UploadSaveRequest(BaseModel):
    captured_at: Optional[datetime] = None
    site_name: Optional[str] = None
    location_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    depth_m: Optional[float] = None


class AdminSummary(BaseModel):
    total_uploads: int
    count_healthy: int
    count_bleaching: int
    count_dead: int
    avg_confidence: float
