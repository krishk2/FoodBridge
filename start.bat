@echo off
setlocal EnableExtensions
title FoodBridge Launcher
cd /d "%~dp0"

echo ========================================
echo         FoodBridge Service Launcher
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not on PATH.
    echo Install Node.js 20+ from https://nodejs.org/ and try again.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] npm is not available on PATH.
    pause
    exit /b 1
)

if not exist "node_modules" goto :install_deps
if not exist "server\node_modules" goto :install_deps
if not exist "client\node_modules" goto :install_deps
goto :after_deps

:install_deps
echo [INFO] Installing dependencies via npm run install:all...
call npm run install:all
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies.
    pause
    exit /b 1
)

:after_deps
set "MODE=%~1"
if /I "%MODE%"=="demo" goto :start_demo
if /I "%MODE%"=="docker" goto :start_docker
if /I "%MODE%"=="local" goto :start_local

echo Choose database mode:
echo   [1] Demo mode  - In-memory MongoDB with auto-seeded sample data (no setup)
echo   [2] Docker DB  - Start mongo:7 container via docker compose + seed
echo   [3] Local DB   - Use existing MongoDB from server\.env (or localhost:27017)
echo.
choice /C 123 /N /M "Select option [1, 2, or 3]: "
if errorlevel 3 goto :start_local
if errorlevel 2 goto :start_docker
goto :start_demo

:start_demo
echo.
echo [INFO] Starting FoodBridge API (in-memory MongoDB + demo seed)...
start "FoodBridge API" /D "%~dp0" cmd /k "set "USE_IN_MEMORY_DB=true"&& npm run dev:server"
goto :start_client

:start_docker
echo.
where docker >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Docker is not installed or not on PATH.
    echo Run start.bat demo to launch without Docker.
    pause
    exit /b 1
)
echo [INFO] Starting MongoDB container via docker compose...
docker compose up -d
if errorlevel 1 (
    echo [ERROR] Failed to start Docker MongoDB. Is Docker Desktop running?
    pause
    exit /b 1
)
if not exist "server\.env" (
    copy /Y "server\.env.example" "server\.env" >nul
    echo [INFO] Created server\.env from server\.env.example.
)
echo [INFO] Seeding database (skipped automatically if already seeded)...
call npm run seed
if errorlevel 1 (
    echo [WARN] Seed step failed. MongoDB may still be initializing; continuing anyway.
)
echo [INFO] Starting FoodBridge API...
start "FoodBridge API" /D "%~dp0" cmd /k "npm run dev:server"
goto :start_client

:start_local
echo.
if not exist "server\.env" (
    copy /Y "server\.env.example" "server\.env" >nul
    echo [INFO] Created server\.env from server\.env.example.
)
echo [INFO] Starting FoodBridge API...
start "FoodBridge API" /D "%~dp0" cmd /k "npm run dev:server"
goto :start_client

:start_client
echo [INFO] Starting FoodBridge Client (Vite)...
start "FoodBridge Client" /D "%~dp0" cmd /k "npm run dev:client"

echo.
echo ========================================
echo Services launched in separate windows:
echo   Client: http://localhost:5173
echo   API:    http://localhost:5000/api/health
echo.
echo Demo accounts (when seeded / demo mode):
echo   Donor:     donor@foodbridge.demo / FoodBridge123!
echo   Recipient: recipient@foodbridge.demo / FoodBridge123!
echo.
echo Close the API and Client terminal windows to stop them.
echo ========================================
timeout /t 3 >nul
start "" "http://localhost:5173"
endlocal
