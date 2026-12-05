import io
import os
from types import SimpleNamespace

import pytest
from fastapi import UploadFile
from fastapi.testclient import TestClient
from PIL import Image

from app.core.deps import get_db as deps_get_db
from app.core.limiter import limiter
from app.main import app
from app.models.upload import Upload
from app.services.storage import StorageService
from tests.conftest import override_get_db


@pytest.fixture
def isolated_client(db_session):
    app.dependency_overrides[deps_get_db] = override_get_db
    limiter.reset()
    with TestClient(app) as c:
        yield c
    limiter.reset()
    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_storage_exif_transpose_normalizes_dimensions(tmp_path):
    # Create a 40x20 JPEG with EXIF Orientation=6 (90 deg CW -> visual 20x40)
    img = Image.new("RGB", (40, 20), color=(10, 120, 200))
    exif = Image.Exif()
    exif[274] = 6  # Orientation: Rotate 90 CW
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif)
    buf.seek(0)

    upload_file = UploadFile(filename="rotated.jpg", file=buf)
    storage = StorageService(upload_dir=str(tmp_path))
    dest_path, orig_name, _, width, height = await storage.save_file(upload_file, upload_id="BHD-001")

    assert orig_name == "rotated.jpg"
    assert os.path.basename(dest_path).startswith("BHD-001_")
    assert (width, height) == (20, 40)
    with Image.open(dest_path) as saved:
        assert saved.size == (20, 40)


def test_get_image_requires_bearer_and_uses_actual_media_type(isolated_client, db_session, test_user, tmp_path):
    png_path = tmp_path / "BHD-010_test.png"
    Image.new("RGB", (16, 16), color=(0, 180, 180)).save(png_path, format="PNG")

    upload = Upload(
        code="BHD-010",
        user_id=test_user.id,
        image_path=str(png_path),
        original_filename="test.png",
        file_size=png_path.stat().st_size,
        status="saved",
    )
    db_session.add(upload)
    db_session.commit()
    db_session.refresh(upload)

    login_res = isolated_client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "Password123!"},
    )
    token = login_res.json()["access_token"]

    # Query-string token must not authenticate anymore
    no_header_res = isolated_client.get(f"/api/v1/uploads/{upload.id}/image?token={token}")
    assert no_header_res.status_code == 401

    # Bearer header succeeds with image/png content-type
    ok_res = isolated_client.get(
        f"/api/v1/uploads/{upload.id}/image",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert ok_res.status_code == 200
    assert ok_res.headers["content-type"].startswith("image/png")


def test_login_rate_limit_blocks_sixth_attempt(isolated_client, test_user):
    for _ in range(5):
        res = isolated_client.post(
            "/api/v1/auth/login",
            json={"email": test_user.email, "password": "WrongPassword"},
        )
        assert res.status_code == 401

    sixth = isolated_client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "WrongPassword"},
    )
    assert sixth.status_code == 429


def test_analyze_saves_with_code_prefix_and_threadpool(isolated_client, test_user, sample_jpeg_bytes, monkeypatch, tmp_path):
    import app.main as main_mod
    import app.api.uploads as uploads_mod

    fake_classifier = SimpleNamespace(
        model_version="yolo11s-onnx-v1",
        predict=lambda path: {
            "predicted_class": "healthy",
            "confidence": 0.91,
            "prob_bleaching": 0.0,
            "prob_dead": 0.0,
            "prob_healthy": 1.0,
            "detection_count": 1,
            "inference_ms": 12.5,
            "raw_output": "[]",
            "detections": [],
        },
    )
    monkeypatch.setattr(uploads_mod, "storage", StorageService(upload_dir=str(tmp_path)))

    login_res = isolated_client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "Password123!"},
    )
    token = login_res.json()["access_token"]

    # Set classifier after TestClient lifespan runs
    monkeypatch.setattr(main_mod, "classifier", fake_classifier)

    res = isolated_client.post(
        "/api/v1/uploads/analyze",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("coral.jpg", sample_jpeg_bytes, "image/jpeg")},
    )
    assert res.status_code == 201
    data = res.json()
    assert data["code"] == "BHD-001"
    assert os.path.basename(data["image_path"]).startswith("BHD-001_")
