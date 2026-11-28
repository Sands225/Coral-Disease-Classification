def test_register_success(client):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "I Gede Sukadana",
            "email": "gede@sangsit.id",
            "password": "Password123!",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "gede@sangsit.id"
    assert data["role"] == "user"
    assert "password_hash" not in data


def test_register_duplicate_email(client, test_user):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Duplikat",
            "email": test_user.email,
            "password": "Password123!",
        },
    )
    assert res.status_code == 400


def test_login_success(client, test_user):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "Password123!"},
    )
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_wrong_password(client, test_user):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "SalahPassword"},
    )
    assert res.status_code == 401


def test_me_authenticated(client, test_user):
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "Password123!"},
    )
    token = login_res.json()["access_token"]
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["email"] == test_user.email


def test_me_unauthenticated(client):
    res = client.get("/api/v1/auth/me")
    assert res.status_code == 401
