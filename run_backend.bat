@echo off
setlocal
title Dr.Derma AI - FastAPI Backend
cd /d "%~dp0backend"
set "PYTHONPATH=."

echo ========================================================
echo Starting Dr.Derma AI Backend Server (FastAPI + SQLite)
echo Backend API:  http://127.0.0.1:8000
echo Swagger Docs: http://127.0.0.1:8000/docs
echo ========================================================

set "PY_EXE="
if exist "..\.venv\Scripts\python.exe" set "PY_EXE=..\.venv\Scripts\python.exe"
if not defined PY_EXE if exist "..\venv\Scripts\python.exe" set "PY_EXE=..\venv\Scripts\python.exe"

if not defined PY_EXE (
    echo [ERROR] Virtual environment not found at ..\.venv\Scripts\python.exe
    pause
    exit /b 1
)

if not exist "..\.env" (
    echo [ERROR] Missing ..\.env configuration file. Copy .env.example to .env and configure JWT_SECRET_KEY.
    pause
    exit /b 1
)

"%PY_EXE%" -c "import fastapi, uvicorn, sqlalchemy, cv2, numpy, mediapipe, app.config"
if errorlevel 1 (
    echo [ERROR] Backend environment verification failed. Fix dependencies or .env before starting.
    pause
    exit /b 1
)

"%PY_EXE%" run.py
if errorlevel 1 (
    echo [ERROR] Backend server exited with an error.
)
pause
