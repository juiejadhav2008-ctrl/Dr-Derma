@echo off
setlocal
title Dr.Derma AI - Launch All Services
cd /d "%~dp0"

echo ========================================================
echo Dr.Derma AI - Full-Stack Startup Preflight
echo Project Directory: %CD%
echo ========================================================

if not exist "backend\app\main.py" (
    echo [ERROR] backend\app\main.py not found. Run this script from the project root.
    pause
    exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Python virtual environment not found at .venv\Scripts\python.exe
    echo Create it and install backend\requirements.txt before running.
    pause
    exit /b 1
)

if not exist ".env" (
    echo [ERROR] .env file is missing in project root.
    echo Copy .env.example to .env and set a strong JWT_SECRET_KEY (32+ chars^).
    pause
    exit /b 1
)

if not exist "frontend\node_modules\vite\bin\vite.js" (
    echo [ERROR] frontend\node_modules is missing. Run "npm install" inside frontend\ first.
    pause
    exit /b 1
)

echo [CHECK] Verifying backend Python environment and imports...
pushd backend
set "PYTHONPATH=."
"..\.venv\Scripts\python.exe" -c "import fastapi, uvicorn, sqlalchemy, cv2, numpy, mediapipe, app.config, app.main"
if errorlevel 1 (
    popd
    echo [ERROR] Backend dependency or configuration check failed. Run check_environment.bat for details.
    pause
    exit /b 1
)
popd

echo ========================================================
echo Launching Dr.Derma AI Full-Stack Application
echo Backend API:   http://127.0.0.1:8000
echo Swagger Docs:  http://127.0.0.1:8000/docs
echo Frontend UI:   http://localhost:5173
echo ========================================================

start "Dr.Derma Backend" cmd /k ""%~dp0run_backend.bat""
timeout /t 3 /nobreak >nul
start "Dr.Derma Frontend" cmd /k ""%~dp0run_frontend.bat""
timeout /t 3 /nobreak >nul

start http://localhost:5173
echo Application launched! Check the Backend and Frontend windows for live logs.
pause
