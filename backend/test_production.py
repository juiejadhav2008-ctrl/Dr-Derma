"""
Tests for media storage, password reset email, password upgrades, admin access and startup checks.
Run from backend/:  python -m pytest test_production.py
Set TEST_DATABASE_URL (empty throwaway Postgres) and MEDIA_BACKEND=database to test the Vercel setup.
"""

import hashlib
import os
import re
import secrets
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

_TMP = Path(tempfile.mkdtemp(prefix="dermavision_prod_test_"))
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{(_TMP / 'test.db').as_posix()}"
os.environ.setdefault("JWT_SECRET_KEY", secrets.token_urlsafe(48))
os.environ.update(SMTP_HOST="smtp.invalid", SMTP_PORT="587", SMTP_USERNAME="app@example.com", SMTP_PASSWORD="x")
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["GROQ_API_KEY"] = ""

BACKEND = Path(__file__).resolve().parent
sys.path[:0] = [str(BACKEND), str(BACKEND.parent / "scripts")]

from fastapi.testclient import TestClient  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import PasswordReset, User  # noqa: E402
from app.routers import auth as auth_routes  # noqa: E402
from app.services import ai_service, chatbot_service, currency_service, email_service, storage_service as storage  # noqa: E402
import create_admin  # noqa: E402

client = TestClient(app)


def signup():
    name = f"user_{secrets.token_hex(4)}"
    email = f"{name}@example.com"
    res = client.post("/api/auth/register", json={"username": name, "email": email, "password": "Password123!"})
    assert res.status_code == 201, res.text
    body = res.json()
    return name, email, {"Authorization": f"Bearer {body['access_token']}"}, body["user"]


def login(name, password):
    return client.post("/api/auth/login", json={"username_or_email": name, "password": password})


def test_media_round_trip_and_scoped_delete():
    root = f"scans/TEST-{secrets.token_hex(4)}"
    pid = root.split("/")[1]
    a = storage.save_scan_metadata(f"{root}/scan_1", "multi_angle_analysis.json", {"n": 1})
    b = storage.save_scan_metadata(f"{root}/scan_10", "multi_angle_analysis.json", {"n": 10})
    assert storage.load_scan_metadata(f"/uploads/{root}/scan_1/front.jpg") == {"n": 1}
    assert storage.existing_media([a, b, None, f"/uploads/{root}/nope.jpg"]) == {a, b}
    storage.delete_scan_directory(pid, scan_id=1)
    assert storage.existing_media([a, b]) == {b}, "deleting scan 1 must not touch scan 10"
    storage.delete_scan_directory(pid)
    assert storage.read_media(b) is None


@pytest.mark.parametrize("bad", ["/uploads/../app/config.py", "/uploads/", "/etc/passwd", "", None])
def test_media_key_rejects_escapes(bad):
    assert storage.media_key(bad) is None
    assert storage.read_media(bad) is None


def test_scan_media_is_private_and_removed_with_account():
    _, _, headers, _ = signup()
    scan = client.post("/api/scans/mock", headers=headers).json()
    signed = scan["images"]["front"]
    res = client.get(signed)
    assert res.status_code == 200 and res.headers["content-type"] == "image/jpeg"
    assert res.headers["cache-control"].startswith("private")
    assert client.get(signed.split("?")[0]).status_code == 401
    listed = client.get("/api/scans", headers=headers).json()
    assert listed[0]["created_at"].endswith("+00:00"), "times need an offset or browsers show them wrong"
    assert listed[0]["media_available"] is True
    res = client.request("DELETE", "/api/users/profile", headers=headers, json={"password": "Password123!", "confirm_text": "DELETE"})
    assert res.status_code == 200, res.text
    assert client.get(signed).status_code == 404


def test_password_reset_by_email(monkeypatch):
    name, email, _, _ = signup()
    sent = []

    class FakeSMTP:
        def __init__(self, *a, **k): self.tls = False
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def starttls(self, context): self.tls = True
        def login(self, *a): assert self.tls, "credentials must not be sent before TLS"
        def send_message(self, msg): sent.append(msg)

    monkeypatch.setattr(email_service.smtplib, "SMTP", FakeSMTP)
    assert client.get("/api/auth/config").json() == {"password_reset_enabled": True}
    unknown = client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    assert not sent
    known = client.post("/api/auth/forgot-password", json={"email": email})
    assert known.json() == unknown.json(), "replies must not reveal which emails exist"
    assert sent[0]["To"] == email
    code = re.search(r"\n\n(\S+)\n\n", sent[0].get_content()).group(1)
    with SessionLocal() as db:
        assert db.query(PasswordReset).filter_by(email=email).one().token != code, "code must be stored hashed"

    def reset(tok, pw): return client.post("/api/auth/reset-password", json={"token": tok, "new_password": pw}).status_code
    assert reset(code, "abc") == 422
    assert reset("wrong", "NewPassword1!") == 400
    assert reset(code, "NewPassword1!") == 200
    assert reset(code, "Another1!") == 400, "code must work once"
    assert login(name, "Password123!").status_code == 401
    assert login(name, "NewPassword1!").status_code == 200


def test_password_reset_survives_mail_failure_and_can_be_off(monkeypatch):
    _, email, _, _ = signup()
    monkeypatch.setattr(auth_routes, "send_password_reset", lambda *a: (_ for _ in ()).throw(OSError("down")))
    assert client.post("/api/auth/forgot-password", json={"email": email}).status_code == 200
    monkeypatch.setattr(auth_routes, "PASSWORD_RESET_ENABLED", False)
    assert client.get("/api/auth/config").json() == {"password_reset_enabled": False}
    assert client.post("/api/auth/forgot-password", json={"email": email}).status_code == 503


def test_old_password_hash_is_upgraded_on_login():
    name, _, _, _ = signup()
    with SessionLocal.begin() as db:
        db.query(User).filter_by(username=name).one().password_hash = hashlib.sha256(b"OldPass1!dermavision_salt_123").hexdigest()
    assert login(name, "wrong").status_code == 401
    assert login(name, "OldPass1!").status_code == 200
    with SessionLocal() as db:
        assert db.query(User).filter_by(username=name).one().password_hash.startswith("$2")
    assert login(name, "OldPass1!").status_code == 200


def test_password_over_72_bytes_is_a_clean_error():
    res = client.post("/api/auth/register", json={"username": "longpw", "email": "longpw@example.com", "password": "é" * 60})
    assert res.status_code == 422


def test_create_admin_and_honest_accuracy():
    _, email, headers, _ = signup()
    assert client.get("/api/admin/analytics", headers=headers).status_code == 403
    assert create_admin.set_admin("missing@example.com") is False
    assert create_admin.set_admin(email.upper()) is True
    stats = client.get("/api/admin/analytics", headers=headers).json()
    assert stats["model_accuracy"] is None and stats["model_engine"] == "Baseline CV"
    create_admin.set_admin(email, False)
    assert client.get("/api/admin/analytics", headers=headers).status_code == 403


def test_exchange_rate_outage_is_not_retried_per_product(monkeypatch):
    calls = []
    monkeypatch.setattr(currency_service, "_fetch_rate_from_providers", lambda: calls.append(1) or (None, None, None))
    currency_service.clear_rate_cache()
    for _ in range(10):
        currency_service.convert_price_dual_currency({"price": "$10"})
    currency_service.clear_rate_cache()
    assert len(calls) == 1


def test_warmup_needs_login():
    assert client.post("/api/scans/warmup").status_code == 401
    _, _, headers, _ = signup()
    assert client.post("/api/scans/warmup", headers=headers).status_code == 204


def test_photo_without_a_face_is_refused_and_leaves_nothing_behind():
    import cv2
    import numpy as np

    _, _, headers, _ = signup()
    skin_coloured_wall = np.full((720, 540, 3), (138, 164, 202), np.uint8)
    noise = np.random.default_rng(0).integers(0, 255, (720, 540, 3), dtype=np.uint8)
    for picture in (skin_coloured_wall, noise):
        photo = cv2.imencode(".jpg", picture)[1].tobytes()
        res = client.post("/api/scans/analyze", headers=headers, files={"front": ("a.jpg", photo, "image/jpeg")})
        assert res.status_code == 422 and "No face" in res.json()["detail"]
    assert client.get("/api/scans", headers=headers).json() == []
    face = (BACKEND / "test_assets" / "face.jpg").read_bytes()
    res = client.post("/api/scans/analyze", headers=headers, files={"front": ("a.jpg", face, "image/jpeg")})
    assert res.status_code == 200


def test_routine_never_suggests_hair_loss_medicine_by_default():
    _, _, headers, _ = signup()
    routine = client.get("/api/recommendations/routine", headers=headers).text
    assert "minoxidil" not in routine.lower()


def test_tanning_does_not_lower_the_skin_score():
    base = {"Acne": 0.3, "Redness": 0.2}
    light, _ = ai_service.calculate_health_scores({**base, "Tanning": 0.0}, {})
    dark, _ = ai_service.calculate_health_scores({**base, "Tanning": 0.7}, {})
    assert light == dark < 100


def test_offline_chat_does_not_mistake_words_for_greetings():
    assert "Hello!" not in chatbot_service.get_offline_response("which thing should I use?")
    assert "Hello!" in chatbot_service.get_offline_response("hi there")


@pytest.mark.parametrize("env, expected", [
    ({"ENVIRONMENT": "production"}, "DATABASE_URL is required"),
    ({"VERCEL": "1"}, "DATABASE_URL is required"),
    ({"VERCEL": "1", "DATABASE_URL": "sqlite:///x.db"}, "SQLite data is lost"),
    ({"MEDIA_BACKEND": "database", "DATABASE_URL": "sqlite:///x.db"}, "requires a Postgres"),
    ({"VERCEL": "1", "DATABASE_URL": "postgres://u:p@h/d", "MEDIA_BACKEND": "disk"}, "lost on Vercel"),
    ({"VERCEL": "1", "DATABASE_URL": "postgres://u:p@h/d"}, None),
])
def test_startup_checks(env, expected):
    base = {k: v for k, v in os.environ.items() if k not in ("DATABASE_URL", "POSTGRES_URL", "MEDIA_BACKEND", "ENVIRONMENT", "VERCEL")}
    # Empty values stop a developer's own .env from leaking into the check
    base.update({"DATABASE_URL": "", "POSTGRES_URL": "", "MEDIA_BACKEND": "", "ENVIRONMENT": "", **env})
    code = "import app.config as c; print(c.ENVIRONMENT, c.MEDIA_BACKEND, c.DATABASE_URL)"
    proc = subprocess.run([sys.executable, "-c", code], cwd=BACKEND, env=base, capture_output=True, text=True)
    if expected:
        assert proc.returncode != 0 and expected in proc.stderr
    else:
        assert proc.stdout.split() == ["production", "database", "postgresql+psycopg://u:p@h/d"]
