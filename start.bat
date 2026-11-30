@echo off
setlocal enabledelayedexpansion
title Orbito HR Platform - Launcher
cd /d "%~dp0"

:menu
cls
echo ==========================================================
echo    ORBITO HR  -  People Operations Platform
echo ==========================================================
echo.
echo    [1] Local development  (SQLite + Vite + Uvicorn)
echo    [2] Docker Compose     (MySQL + Redis + Jitsi + Nginx)
echo    [3] Run tests          (backend pytest + frontend vitest)
echo    [4] Seed demo data     (local development database)
echo    [5] Stop local servers
echo    [6] Show URLs / credentials
echo    [7] Production stack   (docker compose + prod override)
echo    [0] Exit
echo.
set /p choice="Select an option: "

if "%choice%"=="1" goto local
if "%choice%"=="2" goto docker
if "%choice%"=="3" goto tests
if "%choice%"=="4" goto seed
if "%choice%"=="5" goto stop
if "%choice%"=="6" goto info
if "%choice%"=="7" goto prod
if "%choice%"=="0" goto end
goto menu

:local
cls
echo [1/4] Preparing backend virtual environment...
if not exist "backend\.venv" (
    python -m venv backend\.venv
    call backend\.venv\Scripts\activate.bat
    python -m pip install --upgrade pip
    pip install -r backend\requirements\dev.txt
) else (
    call backend\.venv\Scripts\activate.bat
)
echo [2/4] Applying migrations...
pushd backend
python manage.py migrate --noinput
echo [3/4] Seeding demo data (idempotent)...
python manage.py seed_demo
echo [4/4] Starting Uvicorn and Vite...
start "Orbito API (Uvicorn)" cmd /k "cd /d %~dp0backend && .venv\Scripts\python manage.py migrate --noinput && .venv\Scripts\python -m uvicorn config.asgi:application --host 0.0.0.0 --port 8001 --reload"
popd
echo Waiting for the API to come up...
timeout /t 6 /nobreak >nul
start "Orbito Web (Vite)" cmd /k "cd /d %~dp0frontend && npm install && npm run dev"
echo.
echo Frontend: http://localhost:5173
echo API:      http://localhost:8001/api/
start "" http://localhost:5173
pause
goto menu

:docker
cls
where docker >nul 2>nul
if errorlevel 1 (
    echo Docker was not found. Install Docker Desktop and try again.
    pause
    goto menu
)
if not exist ".env" copy ".env.example" ".env" >nul
echo Building and starting the full stack (this can take a few minutes)...
docker compose up -d --build
echo.
echo Waiting for services...
timeout /t 10 /nobreak >nul
docker compose ps
echo.
echo Frontend / API gateway: http://localhost:8080
start "" http://localhost:8080
pause
goto menu

:tests
cls
echo Running backend tests...
pushd backend
if exist ".venv\Scripts\python.exe" (
    .venv\Scripts\python -m pytest
) else (
    python -m pytest
)
popd
echo.
echo Running frontend tests...
pushd frontend
call npm test
popd
pause
goto menu

:seed
cls
pushd backend
if exist ".venv\Scripts\python.exe" (
    .venv\Scripts\python manage.py seed_demo
) else (
    python manage.py seed_demo
)
popd
pause
goto menu

:prod
cls
where docker >nul 2>nul
if errorlevel 1 (
    echo Docker was not found. Install Docker Desktop and try again.
    pause
    goto menu
)
if not exist ".env" copy ".env.example" ".env" >nul
echo Starting the production stack ^(set DJANGO_SECRET_KEY in .env first^)...
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
pause
goto menu

:stop
cls
echo Stopping local servers on ports 5173 and 8001...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5173 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8001 ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul
echo Done.
pause
goto menu

:info
cls
echo Local development
echo   Frontend : http://localhost:5173
echo   API      : http://localhost:8001/api/
echo   Django admin: http://localhost:8001/admin/
echo.
echo Docker Compose
echo   Gateway  : http://localhost:8080
echo   Jitsi    : https://meet.localhost  (configure JITSI_DOMAIN / DNS)
echo.
echo Production
echo   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
echo   Nginx config: nginx/prod.conf  ^(security headers, 4 Uvicorn workers^)
echo.
echo Demo accounts (password: demo1234)
echo   aria    CEO
echo   samira  HR (People Operations)
echo   lina    Team Leader (Product)
echo   omid    Team Leader (Engineering)
echo   diego   Team Member
echo   sara    Team Member
pause
goto menu

:end
endlocal
