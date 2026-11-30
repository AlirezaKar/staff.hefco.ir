@echo off
setlocal
set "ROOT=%~dp0"
cd /d "%ROOT%"
title Orbito HR - Local Development Servers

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

REM Django reads the project-root .env from config.settings.base.
echo Starting Django development server at http://127.0.0.1:8000 ...
start "Orbito Django (8000)" /D "%ROOT%backend" cmd /k "call .venv\Scripts\activate.bat && python manage.py runserver 0.0.0.0:8000"

echo Starting Vite frontend at http://127.0.0.1:5173 ...
start "Orbito Vite (5173)" /D "%ROOT%frontend" cmd /k "set API_PROXY=http://127.0.0.1:8000 && set WS_PROXY=ws://127.0.0.1:8000 && npm run dev"

echo.
echo Both servers are launching in separate windows.
echo Frontend:     http://localhost:5173
echo Django API:   http://localhost:8000/api/
echo Django admin: http://localhost:8000/admin/
endlocal
