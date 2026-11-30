@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Orbito HR - Development and Django Tools
call :load_dev_config

:menu
cls
echo ==========================================================
echo    ORBITO HR  -  WEBSITE TESTING AND DEBUGGING
 echo ==========================================================
echo.
echo    [1] Start website (Django + Vite)
echo    [2] Run backend tests (pytest)
echo    [3] Run frontend tests (Vitest)
echo    [4] Seed / reset demo users and sample data
 echo.
echo    Django commands
echo    [5] Apply migrations (migrate)
echo    [6] Create migrations (makemigrations)
echo    [7] Create admin user (createsuperuser)
echo    [8] Collect static files (collectstatic)
echo    [9] Django system check
 echo   [10] Django shell
 echo.
echo    [11] Stop local development servers (ports %FRONTEND_PORT% and %BACKEND_PORT%)
echo    [12] Show local URLs and demo login
 echo    [0] Exit
echo.
set /p choice="Select an option: "

if "%choice%"=="1" goto website
if "%choice%"=="2" goto backend_tests
if "%choice%"=="3" goto frontend_tests
if "%choice%"=="4" goto seed
if "%choice%"=="5" goto migrate
if "%choice%"=="6" goto makemigrations
if "%choice%"=="7" goto superuser
if "%choice%"=="8" goto collectstatic
if "%choice%"=="9" goto check
if "%choice%"=="10" goto shell
if "%choice%"=="11" goto stop
if "%choice%"=="12" goto info
if "%choice%"=="0" goto end
goto menu

:website
call :check_backend_env
if errorlevel 1 goto menu
call start-dev-server.bat
pause
goto menu

:backend_tests
call :check_backend_env
if errorlevel 1 goto menu
pushd backend
.venv\Scripts\python -m pytest
popd
pause
goto menu

:frontend_tests
if not exist "frontend\node_modules" (
    echo Frontend dependencies are missing. Run npm install in frontend first.
) else (
    pushd frontend
    call npm test
    popd
)
pause
goto menu

:seed
call :check_backend_env
if errorlevel 1 goto menu
pushd backend
.venv\Scripts\python manage.py seed_demo
popd
pause
goto menu

:migrate
call :check_backend_env
if errorlevel 1 goto menu
pushd backend
.venv\Scripts\python manage.py migrate
popd
pause
goto menu

:makemigrations
call :check_backend_env
if errorlevel 1 goto menu
set /p appname="Django app label (blank for all apps): "
pushd backend
if "%appname%"=="" (
    .venv\Scripts\python manage.py makemigrations
) else (
    .venv\Scripts\python manage.py makemigrations %appname%
)
popd
pause
goto menu

:superuser
call :check_backend_env
if errorlevel 1 goto menu
pushd backend
.venv\Scripts\python manage.py createsuperuser
popd
pause
goto menu

:collectstatic
call :check_backend_env
if errorlevel 1 goto menu
pushd backend
.venv\Scripts\python manage.py collectstatic --noinput
popd
pause
goto menu

:check
call :check_backend_env
if errorlevel 1 goto menu
pushd backend
.venv\Scripts\python manage.py check
popd
pause
goto menu

:shell
call :check_backend_env
if errorlevel 1 goto menu
pushd backend
.venv\Scripts\python manage.py shell
popd
pause
goto menu

:stop
echo Stopping local servers listening on ports %FRONTEND_PORT% and %BACKEND_PORT%...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%FRONTEND_PORT% ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%BACKEND_PORT% ^| findstr LISTENING') do taskkill /PID %%a /F >nul 2>nul
echo Done.
pause
goto menu

:info
cls
echo Local development URLs
echo   Website:      http://localhost:%FRONTEND_PORT%
echo   API:          http://localhost:%BACKEND_PORT%/api/
echo   Django admin: http://localhost:%BACKEND_PORT%/admin/
echo   Bind address: %SERVER_IP%
echo.
echo Demo password: demo1234
echo   aria   CEO
echo   samira HR
echo   lina   Team Leader (Product)
echo   omid   Team Leader (Engineering)
echo   diego  Team Member
echo   sara   Team Member
pause
goto menu

:load_dev_config
set "SERVER_IP=0.0.0.0"
set "BACKEND_PORT=8000"
set "FRONTEND_PORT=5173"
set "DEV_PROXY_HOST=127.0.0.1"
if exist ".env.sample" for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env.sample") do set "%%A=%%B"
exit /b 0

:check_backend_env
if not exist "backend\.env" (
    echo Creating backend\.env from backend\.env.example...
    copy "backend\.env.example" "backend\.env" >nul
)
if not exist "backend\.venv\Scripts\python.exe" (
    echo ERROR: backend virtual environment not found at backend\.venv.
    echo Create it with: py -m venv backend\.venv
    echo Then install: backend\.venv\Scripts\python -m pip install -r backend\requirements\dev.txt
    pause
    exit /b 1
)
exit /b 0

:end
endlocal
