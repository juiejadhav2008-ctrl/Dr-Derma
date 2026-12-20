"""
Comprehensive End-to-End Test Suite for Dr.Derma AI (FastAPI + React Decoupled Architecture)
Runs against an isolated temporary SQLite database so dermavision.db is never modified.
Set TEST_DATABASE_URL to run it against an empty throwaway Postgres database instead, and
TEST_FACE_IMAGE to a portrait photo to also check face landmark detection.
Tests authentication, database operations, protected media access, MediaPipe FaceLandmarker,
CV analysis, recommendations, routine generation, chatbot (with fallback), and clinical reports.
"""

import os
import sys
import shutil
import tempfile
import subprocess
from pathlib import Path
import numpy as np
import cv2

# Use an isolated temporary database BEFORE importing app modules
_TEMP_DIR = Path(tempfile.mkdtemp(prefix="dermavision_test_"))
_TEST_DB = _TEMP_DIR / "test_dermavision.db"
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{_TEST_DB.as_posix()}"

from fastapi.testclient import TestClient
from app.main import app
from app.services.ai_service import HAS_MEDIAPIPE, _extract_face_landmarks

client = TestClient(app)


def run_tests():
    print("=" * 60)
    print("STARTING DR.DERMA AI FULL-STACK COMPREHENSIVE TESTS")
    print("=" * 60)

    created_user_patient_id = None
    created_scan_urls = []
    try:
        # 0. Verify JWT_SECRET_KEY validation rejects missing/insecure secret
        backend_dir = Path(__file__).resolve().parent
        bad_env = os.environ.copy()
        bad_env["JWT_SECRET_KEY"] = "CHANGE_ME_INSECURE"
        bad_env["PYTHONPATH"] = str(backend_dir)
        proc = subprocess.run(
            [sys.executable, "-c", "import app.config"],
            cwd=str(backend_dir),
            env=bad_env,
            capture_output=True,
            text=True,
        )
        assert proc.returncode != 0, "Expected backend config to reject insecure JWT_SECRET_KEY"
        print("OK 0. JWT_SECRET_KEY security validation rejects insecure secret")

        # 1. Health check
        res = client.get("/api/health")
        assert res.status_code == 200, f"Health check failed: {res.text}"
        print("OK 1. Backend Health Check:", res.json())

        # 2. Register New User
        unique_user = f"testuser_{os.urandom(3).hex()}"
        reg_payload = {
            "username": unique_user,
            "email": f"{unique_user}@example.com",
            "password": "Password123!",
            "age": 28,
            "skin_type": "Oily",
            "hair_type": "Wavy",
            "gender": "Female",
            "medical_history": "Mild acne history",
        }
        res = client.post("/api/auth/register", json=reg_payload)
        assert res.status_code == 201, f"Registration failed: {res.text}"
        auth_data = res.json()
        token = auth_data["access_token"]
        user_data = auth_data["user"]
        created_user_patient_id = user_data["patient_id"]
        assert user_data["username"] == unique_user
        assert created_user_patient_id.startswith("DRM-")
        print(f"OK 2. User Registration: Patient ID {created_user_patient_id}")

        headers = {"Authorization": f"Bearer {token}"}

        # 3. Login User (case-insensitive)
        res = client.post("/api/auth/login", json={
            "username_or_email": unique_user.upper(),
            "password": "Password123!",
        })
        assert res.status_code == 200, f"Login failed: {res.text}"
        print("OK 3. Authentication & JWT Token Verification")

        # 4. Profile fetch and update
        res = client.get("/api/users/profile", headers=headers)
        assert res.status_code == 200
        res = client.put("/api/users/profile", headers=headers, json={"age": 29, "skin_type": "Combination"})
        assert res.status_code == 200 and res.json()["age"] == 29
        print("OK 4. Profile Management & Database Update")

        # 5. Test Mock Scan Generation
        res = client.post("/api/scans/mock", headers=headers)
        assert res.status_code == 200, f"Mock scan failed: {res.text}"
        mock_scan = res.json()
        assert mock_scan["skin_health_score"] > 0
        assert mock_scan["hair_health_score"] > 0
        assert len(mock_scan["recommendations"]) > 0
        for u in list((mock_scan.get("images") or {}).values()) + [
            (mock_scan.get("skin_analysis") or {}).get("heatmap_data")
        ]:
            if u and isinstance(u, str) and u.startswith("/uploads/"):
                created_scan_urls.append(u)
        print(f"OK 5. Mock Scan Generator: Scan #{mock_scan['id']} (Skin: {mock_scan['skin_health_score']}, Hair: {mock_scan['hair_health_score']})")

        # 6. Test Actual Image Upload, MediaPipe Landmarks & Protected Media Access
        assert HAS_MEDIAPIPE, "MediaPipe should be available in .venv"
        sample_face = os.getenv("TEST_FACE_IMAGE")
        if sample_face:
            real_face = cv2.imread(sample_face)
            lms = _extract_face_landmarks(real_face)
            assert lms is not None and len(lms) >= 468, "MediaPipe landmark detection failed on real face image"
            img_bytes = cv2.imencode(".jpg", real_face)[1].tobytes()
            print(f"OK 6a. Face landmarks detected: {len(lms)}")
        else:
            test_img = np.zeros((480, 640, 3), dtype=np.uint8)
            test_img[:] = (210, 225, 235)
            cv2.circle(test_img, (320, 240), 25, (0, 0, 255), -1)
            _, buffer = cv2.imencode(".jpg", test_img)
            img_bytes = buffer.tobytes()

        files = {
            "front": ("front.jpg", img_bytes, "image/jpeg"),
            "top_scalp": ("scalp.jpg", img_bytes, "image/jpeg"),
        }

        res = client.post("/api/scans/analyze", headers=headers, files=files)
        assert res.status_code == 200, f"Image upload and CV analysis failed: {res.text}"
        scan_detail = res.json()
        assert scan_detail["skin_analysis"] is not None
        assert scan_detail["hair_analysis"] is not None
        heatmap_signed_url = scan_detail["skin_analysis"]["heatmap_data"]
        assert heatmap_signed_url is not None and "sig=" in heatmap_signed_url
        created_scan_urls.append(heatmap_signed_url)

        # Verify unauthenticated /uploads/ access is blocked (401), signed URL works (200), owner Bearer JWT works (200)
        raw_heatmap_path = heatmap_signed_url.split("?", 1)[0]
        unauth_resp = client.get(raw_heatmap_path)
        assert unauth_resp.status_code == 401, f"Expected 401 for unauthenticated upload access, got {unauth_resp.status_code}"
        signed_resp = client.get(heatmap_signed_url)
        assert signed_resp.status_code == 200, f"Expected 200 for signed upload access, got {signed_resp.status_code}"
        jwt_resp = client.get(raw_heatmap_path, headers=headers)
        assert jwt_resp.status_code == 200, f"Expected 200 for owner JWT upload access, got {jwt_resp.status_code}"
        print(f"OK 6. CV + MediaPipe Analysis & Protected Media Access: {raw_heatmap_path}")

        # 7. Test Recommendations API
        res = client.get("/api/recommendations/latest", headers=headers)
        assert res.status_code == 200
        recs = res.json()
        assert len(recs) > 0 and "products" in recs[0]
        print(f"OK 7. Personalized Recommendations: {len(recs)} clinical items generated")

        # 8. Test Routine Generator API (verify unique step numbers for age >= 28)
        res = client.get("/api/recommendations/routine", headers=headers)
        assert res.status_code == 200
        routine = res.json()
        assert len(routine["morning"]) > 0 and len(routine["night"]) > 0 and len(routine["weekly"]) > 0
        night_steps = [s["step"] for s in routine["night"]]
        assert night_steps == list(range(1, len(night_steps) + 1)), f"Duplicate/bad night steps: {night_steps}"
        print(f"OK 8. Routine Generator: Morning ({len(routine['morning'])}), Night ({len(routine['night'])}), Weekly ({len(routine['weekly'])})")

        # 9. Test Chatbot API
        res = client.post("/api/chatbot/message", headers=headers, json={
            "message": "What is the best way to treat acne and pimples?",
            "scan_id": scan_detail["id"],
        })
        assert res.status_code == 200, f"Chatbot failed: {res.text}"
        chat_resp = res.json()
        assert len(chat_resp["reply"]) > 20
        print(f"OK 9. Chatbot Engine ({chat_resp['source']}): '{chat_resp['reply'][:60]}...'")

        # 10. Test Clinical HTML Report & CSV Export
        res = client.get(f"/api/reports/{scan_detail['id']}/html", headers=headers)
        assert res.status_code == 200 and "Dr.Derma" in res.text and "Clinical" in res.text
        print("OK 10a. Printable Clinical HTML Report")

        res = client.get("/api/reports/export/csv", headers=headers)
        assert res.status_code == 200 and "Scan ID,Date,Skin Health Score" in res.text
        print("OK 10b. Historical CSV Export")

        # 11. Test Admin Analytics RBAC Restriction & Feedback
        res = client.get("/api/admin/analytics", headers=headers)
        assert res.status_code == 403, f"Expected 403 Forbidden for non-admin, got {res.status_code}"
        print("OK 11a. Admin Analytics RBAC Restriction (403 Forbidden)")

        res = client.post("/api/admin/feedback", headers=headers, json={
            "rating": 5,
            "message": "Excellent biomarker accuracy and fast diagnosis!",
        })
        assert res.status_code == 200
        print("OK 11b. Patient Feedback Submission")

        # 11c. Cross-user isolation: User B cannot access User A's scan, report, or upload file
        other_user = f"otheruser_{os.urandom(3).hex()}"
        res_b = client.post("/api/auth/register", json={
            "username": other_user,
            "email": f"{other_user}@example.com",
            "password": "Password123!",
        })
        assert res_b.status_code == 201
        headers_b = {"Authorization": f"Bearer {res_b.json()['access_token']}"}
        assert client.get(f"/api/scans/{scan_detail['id']}", headers=headers_b).status_code == 403
        assert client.get(f"/api/reports/{scan_detail['id']}/html", headers=headers_b).status_code == 403
        assert client.delete(f"/api/scans/{scan_detail['id']}", headers=headers_b).status_code == 403
        assert client.get(raw_heatmap_path, headers=headers_b).status_code == 403
        print("OK 11c. Cross-User Isolation (403 on other patient's scan/report/media)")

        # 12. Test missing-media graceful handling (simulate a missing file)
        from app.services.storage_service import delete_uploaded_file as remove_media
        remove_media(raw_heatmap_path)
        res_missing = client.get(f"/api/scans/{scan_detail['id']}", headers=headers)
        assert res_missing.status_code == 200
        missing_body = res_missing.json()
        assert missing_body["media_available"] is False
        assert "heatmap" in missing_body["missing_media"]
        assert missing_body["skin_analysis"]["heatmap_data"] is None
        assert missing_body["media_unavailable_message"]
        print("OK 12. Missing-Media Graceful Handling (no 404 URL exposed, DB preserved)")

        # 12b. Test oversized upload rejection (413 Payload Too Large)
        oversized_bytes = b"A" * (10 * 1024 * 1024 + 1024)
        res_413 = client.post(
            "/api/scans/analyze",
            headers=headers,
            files={"front": ("huge.jpg", oversized_bytes, "image/jpeg")},
        )
        assert res_413.status_code == 413, f"Expected 413 for >10MB upload, got {res_413.status_code}"
        print("OK 12b. Oversized Upload Guardrail (413 Payload Too Large)")

        # 12c. Expired JWT & path traversal & auth rate-limit checks
        from datetime import timedelta
        from app.services.auth_service import create_access_token
        from app.main import reset_rate_limits
        expired_tok = create_access_token({"sub": str(user_data["id"])}, expires_delta=timedelta(seconds=-5))
        assert client.get("/api/users/profile", headers={"Authorization": f"Bearer {expired_tok}"}).status_code == 401
        assert client.get("/uploads/../../.env", headers=headers).status_code in (401, 403, 404)
        reset_rate_limits()
        saw_429 = False
        for _ in range(35):
            r_lim = client.post("/api/auth/login", json={"username_or_email": "nobody@example.com", "password": "bad"})
            if r_lim.status_code == 429:
                saw_429 = True
                break
        reset_rate_limits()
        assert saw_429, "Expected HTTP 429 rate limit on repeated auth attempts"
        print("OK 12c. Expired JWT (401), Path Traversal Protection & Auth Rate Limit (429)")

        # 13. Cleanup test scan records via API so uploaded test files are cleanly removed
        del_res = client.delete("/api/scans", headers=headers)
        assert del_res.status_code == 200
        print("OK 13. Test scan cleanup completed cleanly")

        print("=" * 60)
        print("ALL 13 BACKEND API, SECURITY & DIAGNOSTIC TESTS PASSED!")
        print("=" * 60)
    finally:
        from app.services.storage_service import delete_uploaded_file, delete_scan_directory
        for u in created_scan_urls:
            delete_uploaded_file(u.split("?", 1)[0])
        if created_user_patient_id:
            delete_scan_directory(created_user_patient_id)
        shutil.rmtree(_TEMP_DIR, ignore_errors=True)


if __name__ == "__main__":
    run_tests()
