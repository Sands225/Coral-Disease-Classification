from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.core.deps import get_db as deps_get_db
from app.core.limiter import limiter
from app.main import app
from app.models.prediction import Prediction
from app.models.upload import Upload
from tests.conftest import override_get_db


@pytest.fixture
def isolated_client(db_session):
    app.dependency_overrides[deps_get_db] = override_get_db
    limiter.reset()
    with TestClient(app) as c:
        yield c
    limiter.reset()
    app.dependency_overrides.clear()


def _admin_headers(client, test_admin):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": test_admin.email, "password": "Admin1234!"},
    )
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_admin_spatial_overview_filters_and_aggregates_trends(isolated_client, db_session, test_user, test_admin):
    now = datetime.now(tz=timezone.utc)
    yesterday = now - timedelta(days=1)
    last_week = now - timedelta(days=7)

    rows = [
        ("BHD-001", "saved", "Spot A", -8.075, 115.175, "bleaching", yesterday),
        ("BHD-002", "saved", "Spot A", -8.076, 115.176, "healthy", yesterday),
        ("BHD-003", "saved", "Spot B", None, None, "dead", last_week),
        ("BHD-004", "draft", "Spot A", -8.077, 115.177, "bleaching", now),
    ]
    for code, status, site, lat, lng, cls_name, created in rows:
        u = Upload(
            code=code,
            user_id=test_user.id,
            image_path=f"uploads/{code}.jpg",
            original_filename=f"{code}.jpg",
            file_size=1024,
            site_name=site,
            latitude=lat,
            longitude=lng,
            status=status,
            created_at=created,
        )
        db_session.add(u)
        db_session.commit()
        db_session.refresh(u)

        p = Prediction(
            upload_id=u.id,
            model_version="yolo11s-onnx-v1",
            predicted_class=cls_name,
            confidence=0.85,
            prob_bleaching=1.0 if cls_name == "bleaching" else 0.0,
            prob_dead=1.0 if cls_name == "dead" else 0.0,
            prob_healthy=1.0 if cls_name == "healthy" else 0.0,
            inference_ms=12.0,
            detection_count=1,
            raw_output="[]",
        )
        db_session.add(p)
        db_session.commit()

    headers = _admin_headers(isolated_client, test_admin)

    # Full saved spatial overview
    res = isolated_client.get("/api/v1/admin/spatial", headers=headers)
    assert res.status_code == 200
    data = res.json()
    # BHD-001 and BHD-002 have coords and are saved (BHD-003 has no coords, BHD-004 is draft)
    assert [pt["code"] for pt in data["points"]] == ["BHD-002", "BHD-001"]
    trends = {t["site_name"]: t for t in data["site_trends"]}
    assert trends["Spot A"]["total"] == 2
    assert trends["Spot A"]["bleaching_rate"] == 0.5
    assert trends["Spot B"]["count_dead"] == 1

    # Date filter excludes last_week (BHD-003)
    date_from = yesterday.date().isoformat()
    filtered = isolated_client.get(f"/api/v1/admin/spatial?date_from={date_from}", headers=headers)
    assert filtered.status_code == 200
    f_trends = {t["site_name"]: t for t in filtered.json()["site_trends"]}
    assert "Spot B" not in f_trends


def test_admin_gradcam_returns_png_overlay(isolated_client, db_session, test_user, test_admin, tmp_path):
    img_path = tmp_path / "BHD-020_coral.jpg"
    Image.new("RGB", (320, 240), color=(25, 110, 140)).save(img_path, format="JPEG")

    u = Upload(
        code="BHD-020",
        user_id=test_user.id,
        image_path=str(img_path),
        original_filename="coral.jpg",
        file_size=img_path.stat().st_size,
        width=320,
        height=240,
        status="saved",
    )
    db_session.add(u)
    db_session.commit()
    db_session.refresh(u)

    headers = _admin_headers(isolated_client, test_admin)
    res = isolated_client.get(
        f"/api/v1/admin/uploads/{u.id}/gradcam?target_class=bleaching",
        headers=headers,
    )
    assert res.status_code == 200
    assert res.headers["content-type"] == "image/png"
    assert res.headers["x-xai-method"] in ("pytorch-gradcam", "onnx-multiscale-activation")
    assert res.content[:8] == b"\x89PNG\r\n\x1a\n"
