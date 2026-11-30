@echo off
setlocal
set "ROOT=%~dp0"
cd /d "%ROOT%"
title Orbito HR - Local Development Servers

REM Load only development host/port keys. Local .env values override the sample.
set "SERVER_IP=0.0.0.0"
set "BACKEND_PORT=8000"
set "FRONTEND_PORT=5173"
set "DEV_PROXY_HOST=127.0.0.1"
if exist ".env.example" for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env.example") do (
    if /i "%%A"=="SERVER_IP" set "SERVER_IP=%%B"
    if /i "%%A"=="BACKEND_PORT" set "BACKEND_PORT=%%B"
    if /i "%%A"=="FRONTEND_PORT" set "FRONTEND_PORT=%%B"
    if /i "%%A"=="DEV_PROXY_HOST" set "DEV_PROXY_HOST=%%B"
)
if exist ".env" for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env") do (
    if /i "%%A"=="SERVER_IP" set "SERVER_IP=%%B"
    if /i "%%A"=="BACKEND_PORT" set "BACKEND_PORT=%%B"
    if /i "%%A"=="FRONTEND_PORT" set "FRONTEND_PORT=%%B"
    if /i "%%A"=="DEV_PROXY_HOST" set "DEV_PROXY_HOST=%%B"
)

if not exist "backend\.env" (
    echo Creating backend\.env from backend\.env.example...
    copy "backend\.env.example" "backend\.env" >nul
)
if not exist "backend\.venv\Scripts\python.exe" (
    echo ERROR: backend\.venv was not found.
    echo Create it with: py -m venv backend\.venv
    echo Then install dependencies: backend\.venv\Scripts\python -m pip install -r backend\requirements\dev.txt
    pause
    exit /b 1
)
if not exist "frontend\node_modules" (
    echo ERROR: frontend dependencies are not installed.
    echo Run: cd frontend ^&^& npm install
    pause
    exit /b 1
)

set "API_BASE=http://%DEV_PROXY_HOST%:%BACKEND_PORT%"
set "WS_BASE=ws://%DEV_PROXY_HOST%:%BACKEND_PORT%"
echo Applying database migrations before starting Django...
start "Orbito Django (%BACKEND_PORT%)" /D "%ROOT%backend" cmd /k "call .venv\Scripts\activate.bat && python manage.py migrate --noinput && echo Starting Django at %SERVER_IP%:%BACKEND_PORT% && python manage.py runserver %SERVER_IP%:%BACKEND_PORT%"

echo Starting Vite at %SERVER_IP%:%FRONTEND_PORT% ...
start "Orbito Vite (%FRONTEND_PORT%)" /D "%ROOT%frontend" cmd /k "set API_PROXY=%API_BASE% && set WS_PROXY=%WS_BASE% && npm run dev -- --host %SERVER_IP% --port %FRONTEND_PORT%"

echo.
echo Both servers are launching in separate windows.
echo Frontend:     http://localhost:%FRONTEND_PORT%
echo Django API:   http://localhost:%BACKEND_PORT%/api/
echo Django admin: http://localhost:%BACKEND_PORT%/admin/
endlocal
