@echo off
setlocal
title Dr.Derma AI - Environment Diagnostic
cd /d "%~dp0"

echo ========================================================
echo Dr.Derma AI - Environment & Dependency Check
echo Project Directory: %CD%
echo ========================================================

if not exist ".venv\Scripts\python.exe" (
    echo [FAIL] .venv\Scripts\python.exe not found.
    pause
    exit /b 1
)

echo [1/6] Python Version:
".venv\Scripts\python.exe" --version
if errorlevel 1 (
    echo [FAIL] Failed to execute .venv Python.
    pause
    exit /b 1
)

echo.
echo [2/6] Package Dependency Consistency (pip check):
".venv\Scripts\python.exe" -m pip check
if errorlevel 1 (
    echo [FAIL] Dependency conflicts detected.
    pause
    exit /b 1
)

echo.
echo [3/6] Core Backend & AI/CV Imports:
".venv\Scripts\python.exe" -c "import fastapi, uvicorn, sqlalchemy, pydantic, bcrypt, jose, cv2, numpy, mediapipe, PIL, groq, requests; print('All core packages imported OK:', 'numpy=' + numpy.__version__, 'cv2=' + cv2.__version__, 'mediapipe=' + mediapipe.__version__)"
if errorlevel 1 (
    echo [FAIL] One or more core imports failed.
    pause
    exit /b 1
)

echo.
echo [4/6] Environment & Model Files:
if not exist ".env" (
    echo [FAIL] Missing .env file.
    pause
    exit /b 1
)
if not exist "backend\app\ml\models\face_landmarker.task" (
    echo [FAIL] Missing backend\app\ml\models\face_landmarker.task
    pause
    exit /b 1
)
echo [PASS] .env and face_landmarker.task present.

echo.
echo [5/6] Frontend Node.js & Dependencies:
where node >nul 2>&1
if errorlevel 1 (
    echo [FAIL] Node.js not found on PATH.
    pause
    exit /b 1
)
node -v
if not exist "frontend\node_modules\vite\bin\vite.js" (
    echo [FAIL] frontend\node_modules missing.
    pause
    exit /b 1
)
echo [PASS] Node.js and frontend\node_modules verified.

echo.
echo [6/6] MediaPipe FaceLandmarker Check:
pushd backend
set "PYTHONPATH=."
"..\.venv\Scripts\python.exe" -c "from app.services.ai_service import _get_face_landmarker; raise SystemExit(0 if _get_face_landmarker() else 1)"
set "RC=%errorlevel%"
popd
if not "%RC%"=="0" (
    echo [FAIL] The face landmark model could not be loaded.
    pause
    exit /b %RC%
)

echo.
echo ========================================================
echo ALL ENVIRONMENT CHECKS PASSED!
echo ========================================================
pause
