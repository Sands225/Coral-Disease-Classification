from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.core.deps import get_db as deps_get_db
from app.main import app
from app.models.prediction import Prediction
from app.models.upload import Upload
from app.services.classifier import CoralClassifier
from app.services.code_generator import generate_upload_code
from tests.conftest import override_get_db


@pytest.fixture
def isolated_client(db_session):
    app.dependency_overrides[deps_get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _get_token(client, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]


def _seed_upload(
    db_session,
    *,
    user_id: int,
    code: str,
    status: str = "saved",
    predicted_class: str = "healthy",
    confidence: float = 0.9,
) -> Upload:
    upload = Upload(
        code=code,
        user_id=user_id,
        image_path=f"uploads/{code}.jpg",
        original_filename=f"{code}.jpg",
        file_size=1024,
        status=status,
    )
    db_session.add(upload)
    db_session.commit()
    db_session.refresh(upload)

    pred = Prediction(
        upload_id=upload.id,
        model_version="yolo11s-onnx-v1",
        predicted_class=predicted_class,
        confidence=confidence,
        prob_bleaching=1.0 if predicted_class == "bleaching" else 0.0,
        prob_dead=1.0 if predicted_class == "dead" else 0.0,
        prob_healthy=1.0 if predicted_class == "healthy" else 0.0,
        inference_ms=10.0,
        detection_count=0 if predicted_class == "no_detection" else 1,
        raw_output="[]",
    )
    db_session.add(pred)
    db_session.commit()
    return upload


def test_generate_upload_code_avoids_collision_after_delete(db_session, test_user):
    u1 = _seed_upload(db_session, user_id=test_user.id, code="BHD-001")
    _seed_upload(db_session, user_id=test_user.id, code="BHD-002")

    # Delete the first upload; count is now 1, so naive count+1 would collide with BHD-002
    db_session.delete(u1)
    db_session.commit()

    next_code = generate_upload_code(db_session)
    assert next_code == "BHD-003"


def test_classifier_zero_detections_returns_no_detection():
    clf = object.__new__(CoralClassifier)
    clf.model_version = "yolo11s-onnx-v1"
    clf.model = lambda *args, **kwargs: [SimpleNamespace(boxes=[])]

    result = clf.predict("dummy.jpg")
    assert result["predicted_class"] == "no_detection"
    assert result["confidence"] == 0.0
    assert result["prob_healthy"] == 0.0
    assert result["prob_bleaching"] == 0.0
    assert result["prob_dead"] == 0.0
    assert result["detection_count"] == 0


def test_admin_filters_saved_only_and_paginates(isolated_client, db_session, test_user, test_admin):
    _seed_upload(db_session, user_id=test_user.id, code="BHD-001", status="draft", predicted_class="bleaching")
    _seed_upload(db_session, user_id=test_user.id, code="BHD-002", status="saved", predicted_class="healthy", confidence=0.88)
    _seed_upload(db_session, user_id=test_user.id, code="BHD-003", status="saved", predicted_class="no_detection", confidence=0.0)

    admin_token = _get_token(isolated_client, test_admin.email, "Admin1234!")
    headers = {"Authorization": f"Bearer {admin_token}"}

    summary_res = isolated_client.get("/api/v1/admin/summary", headers=headers)
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["total_uploads"] == 2
    assert summary["count_healthy"] == 1
    assert summary["count_bleaching"] == 0
    assert summary["avg_confidence"] == 0.88

    list_res = isolated_client.get("/api/v1/admin/uploads?page=1&size=1", headers=headers)
    assert list_res.status_code == 200
    payload = list_res.json()
    assert payload["total"] == 2
    assert payload["pages"] == 2
    assert len(payload["items"]) == 1
    assert payload["items"][0]["uploader_name"] == test_user.full_name

    csv_res = isolated_client.get("/api/v1/admin/export.csv?class=healthy", headers=headers)
    assert csv_res.status_code == 200
    assert "BHD-002" in csv_res.text
    assert "BHD-001" not in csv_res.text
    assert test_user.full_name in csv_res.text


def test_my_uploads_paginated(isolated_client, db_session, test_user):
    _seed_upload(db_session, user_id=test_user.id, code="BHD-001", status="saved")
    _seed_upload(db_session, user_id=test_user.id, code="BHD-002", status="saved")
    _seed_upload(db_session, user_id=test_user.id, code="BHD-003", status="saved")

    user_token = _get_token(isolated_client, test_user.email, "Password123!")
    res = isolated_client.get(
        "/api/v1/uploads/me?page=2&size=2",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 3
    assert data["page"] == 2
    assert data["pages"] == 2
    assert len(data["items"]) == 1
