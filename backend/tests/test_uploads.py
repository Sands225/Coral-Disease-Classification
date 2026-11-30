from app.models.upload import Upload
from app.models.prediction import Prediction


def _get_token(client, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return res.json()["access_token"]


def test_upload_invalid_file_type(client, test_user):
    token = _get_token(client, test_user.email, "Password123!")
    res = client.post(
        "/api/v1/uploads/analyze",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("test.txt", b"bukan gambar", "text/plain")},
    )
    assert res.status_code == 400


def test_upload_no_model_graceful_error(client, test_user, sample_jpeg_bytes):
    token = _get_token(client, test_user.email, "Password123!")
    res = client.post(
        "/api/v1/uploads/analyze",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("coral.jpg", sample_jpeg_bytes, "image/jpeg")},
    )
    # Jika model belum tersedia di backend/models/yolo11s_marjan_best.onnx -> 503
    assert res.status_code in (200, 503)


def test_role_guard_user_cannot_access_admin(client, test_user):
    token = _get_token(client, test_user.email, "Password123!")
    res = client.get("/api/v1/admin/summary", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_admin_can_access_summary(client, test_admin):
    token = _get_token(client, test_admin.email, "Admin1234!")
    res = client.get("/api/v1/admin/summary", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.json()
    assert "total_uploads" in data


def test_save_draft_to_saved(client, db_session, test_user):
    upload = Upload(
        code="BHD-001",
        user_id=test_user.id,
        image_path="uploads/dummy.jpg",
        original_filename="dummy.jpg",
        file_size=1024,
        status="draft",
    )
    db_session.add(upload)
    db_session.commit()
    db_session.refresh(upload)

    pred = Prediction(
        upload_id=upload.id,
        model_version="yolo11n-v1",
        predicted_class="healthy",
        confidence=0.92,
        prob_bleaching=0.0,
        prob_dead=0.0,
        prob_healthy=1.0,
        inference_ms=42.0,
        detection_count=1,
        raw_output="[]",
    )
    db_session.add(pred)
    db_session.commit()

    token = _get_token(client, test_user.email, "Password123!")
    res = client.patch(
        f"/api/v1/uploads/{upload.id}/save",
        headers={"Authorization": f"Bearer {token}"},
        json={},
    )
    assert res.status_code == 200
    assert res.json()["status"] == "saved"
