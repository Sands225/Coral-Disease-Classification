import io
import json
import zipfile
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.core.deps import get_db as deps_get_db
from app.core.limiter import limiter
from app.main import app
from app.models.prediction import Prediction
from app.models.upload import Upload
from app.services.classifier import CoralClassifier
from tests.conftest import override_get_db


class _FakeScalar:
    def __init__(self, val: float):
        self._val = val

    def item(self) -> float:
        return self._val


class _FakeCoords:
    def __init__(self, coords):
        self._coords = coords

    def tolist(self):
        return list(self._coords)


class _FakeBox:
    def __init__(self, cls_idx: int, conf: float, xyxy):
        self.cls = _FakeScalar(cls_idx)
        self.conf = _FakeScalar(conf)
        self.xyxy = [_FakeCoords(xyxy)]


@pytest.fixture
def isolated_client(db_session):
    app.dependency_overrides[deps_get_db] = override_get_db
    limiter.reset()
    with TestClient(app) as c:
        yield c
    limiter.reset()
    app.dependency_overrides.clear()


def test_classifier_area_weighted_aggregation_and_explicit_params():
    captured_kwargs = {}

    def fake_model(path, **kwargs):
        captured_kwargs.update(kwargs)
        # 1 large bleaching box (area 40000) vs 2 small healthy boxes (area 400 each = 800)
        return [
            SimpleNamespace(
                boxes=[
                    _FakeBox(0, 0.85, [0.0, 0.0, 200.0, 200.0]),
                    _FakeBox(2, 0.95, [0.0, 0.0, 20.0, 20.0]),
                    _FakeBox(2, 0.95, [30.0, 0.0, 50.0, 20.0]),
                ]
            )
        ]

    clf = object.__new__(CoralClassifier)
    clf.model_version = "yolo11s-onnx-v1"
    clf.imgsz = 640
    clf.conf = 0.25
    clf.iou = 0.70
    clf.enhance_underwater = False
    clf.model = fake_model

    result = clf.predict("dummy.jpg")
    assert captured_kwargs == {"imgsz": 640, "conf": 0.25, "iou": 0.70, "verbose": False}
    assert result["predicted_class"] == "bleaching"
    assert result["confidence"] == 0.85
    assert result["prob_bleaching"] > 0.98
    assert result["prob_healthy"] < 0.02
    assert result["detection_count"] == 3


def test_admin_verify_and_yolo_dataset_export(isolated_client, db_session, test_user, test_admin, tmp_path):
    img_path = tmp_path / "BHD-001_sample.jpg"
    Image.new("RGB", (100, 100), color=(30, 140, 160)).save(img_path, format="JPEG")

    upload = Upload(
        code="BHD-001",
        user_id=test_user.id,
        image_path=str(img_path),
        original_filename="sample.jpg",
        file_size=img_path.stat().st_size,
        width=100,
        height=100,
        status="saved",
    )
    db_session.add(upload)
    db_session.commit()
    db_session.refresh(upload)

    raw_boxes = [
        {"cls": 2, "cls_name": "healthy", "conf": 0.72, "xyxy": [10.0, 20.0, 50.0, 60.0], "area": 1600.0}
    ]
    pred = Prediction(
        upload_id=upload.id,
        model_version="yolo11s-onnx-v1",
        predicted_class="healthy",
        confidence=0.72,
        prob_bleaching=0.0,
        prob_dead=0.0,
        prob_healthy=1.0,
        inference_ms=15.0,
        detection_count=1,
        raw_output=json.dumps(raw_boxes),
    )
    db_session.add(pred)
    db_session.commit()

    login_res = isolated_client.post(
        "/api/v1/auth/login",
        json={"email": test_admin.email, "password": "Admin1234!"},
    )
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Expert corrects healthy -> bleaching
    verify_res = isolated_client.patch(
        f"/api/v1/admin/uploads/{upload.id}/verify",
        headers=headers,
        json={"verified_class": "bleaching", "verification_note": "Partial bleaching"},
    )
    assert verify_res.status_code == 200
    verified_pred = verify_res.json()["predictions"][0]
    assert verified_pred["verified_class"] == "bleaching"
    assert verified_pred["verification_note"] == "Partial bleaching"

    # CSV includes verification fields
    csv_res = isolated_client.get("/api/v1/admin/export.csv", headers=headers)
    assert csv_res.status_code == 200
    assert "verified_class" in csv_res.text
    assert "Partial bleaching" in csv_res.text

    # YOLO dataset ZIP export contains data.yaml, image, remapped label, and manifest.csv
    zip_res = isolated_client.get("/api/v1/admin/dataset/export", headers=headers)
    assert zip_res.status_code == 200
    with zipfile.ZipFile(io.BytesIO(zip_res.content), "r") as zf:
        names = set(zf.namelist())
        assert {"data.yaml", "manifest.csv", "images/BHD-001.jpg", "labels/BHD-001.txt"}.issubset(names)
        label_txt = zf.read("labels/BHD-001.txt").decode("utf-8").strip()
        # Class 2 (healthy) corrected to class 0 (bleaching); center (0.3, 0.4), size (0.4, 0.4)
        assert label_txt == "0 0.300000 0.400000 0.400000 0.400000"
