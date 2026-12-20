@echo off
setlocal
title Dr.Derma AI - React Frontend
cd /d "%~dp0frontend"

echo ========================================================
echo Starting Dr.Derma AI Modern Frontend (React + Vite)
echo Frontend URL: http://localhost:5173
echo ========================================================

if not exist "package.json" (
    echo [ERROR] frontend\package.json not found.
    pause
    exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
    echo [ERROR] frontend\node_modules is not installed. Run "npm install" inside frontend\.
    pause
    exit /b 1
)

where npm.cmd >nul 2>&1
if %errorlevel%==0 (
    call npm.cmd run dev
    if errorlevel 1 echo [ERROR] Frontend dev server exited with an error.
    pause
    exit /b %errorlevel%
)

where node >nul 2>&1
if %errorlevel%==0 (
    node node_modules\vite\bin\vite.js --port 5173
    if errorlevel 1 echo [ERROR] Frontend dev server exited with an error.
    pause
    exit /b %errorlevel%
)

set "NODE_EXE="
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE_EXE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE_EXE if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_EXE=%LOCALAPPDATA%\Programs\nodejs\node.exe"

if not defined NODE_EXE (
    echo [ERROR] Node.js was not found on PATH or standard install directories.
    pause
    exit /b 1
)

for %%I in ("%NODE_EXE%") do set "PATH=%%~dpI;%PATH%"
"%NODE_EXE%" node_modules\vite\bin\vite.js --port 5173
if errorlevel 1 echo [ERROR] Frontend dev server exited with an error.
pause
