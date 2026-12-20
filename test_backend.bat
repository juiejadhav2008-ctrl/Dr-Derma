@echo off
setlocal
title Dr.Derma AI - Backend Test Runner
cd /d "%~dp0"

echo ========================================================
echo Running Dr.Derma AI Backend Verification & Test Suite
echo ========================================================

if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] .venv\Scripts\python.exe not found.
    pause
    exit /b 1
)

pushd backend
set "PYTHONPATH=."

"..\.venv\Scripts\python.exe" -m pip install -q -r requirements-dev.txt

echo [1/2] Running storage, password reset, admin and startup tests...
"..\.venv\Scripts\python.exe" -m pytest -q test_production.py
if errorlevel 1 (
    popd
    echo [FAIL] test_production.py failed!
    pause
    exit /b 1
)

echo.
echo [2/2] Running isolated end-to-end API & security test suite...
"..\.venv\Scripts\python.exe" test_suite.py
set "RC=%errorlevel%"
popd

if not "%RC%"=="0" (
    echo [FAIL] test_suite.py failed with exit code %RC%.
    pause
    exit /b %RC%
)

echo.
echo ========================================================
echo ALL BACKEND TESTS PASSED CLEANLY!
echo ========================================================
pause
