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
 echo.
echo    Git management (commands operate on the current branch)
echo    [13] Git status and current branch
echo    [14] List local and origin branches
 echo   [15] Fetch origin
 echo   [16] Fetch all remotes
 echo   [17] Pull origin branch into current branch (fast-forward only)
echo    [18] Push current branch to origin
 echo   [19] Show recent commits
 echo   [20] Show working-tree diff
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
if "%choice%"=="13" goto git_status
if "%choice%"=="14" goto git_branches
if "%choice%"=="15" goto git_fetch_origin
if "%choice%"=="16" goto git_fetch_all
if "%choice%"=="17" goto git_pull_branch
if "%choice%"=="18" goto git_push_current
if "%choice%"=="19" goto git_log
if "%choice%"=="20" goto git_diff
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

:git_status
call :check_git
if errorlevel 1 goto menu
git status --short --branch
echo.
git branch --show-current
pause
goto menu

:git_branches
call :check_git
if errorlevel 1 goto menu
echo Local branches:
git branch
echo.
echo Remote branches:
git branch -r
pause
goto menu

:git_fetch_origin
call :check_git
if errorlevel 1 goto menu
git fetch origin
pause
goto menu

:git_fetch_all
call :check_git
if errorlevel 1 goto menu
git fetch --all
pause
goto menu

:git_pull_branch
call :check_git
if errorlevel 1 goto menu
echo Remote branches available (run Fetch first if this list is outdated):
git branch -r
set "gitBranch="
set /p gitBranch="Enter an origin branch name (without origin/): "
if not defined gitBranch goto menu
git show-ref --verify --quiet "refs/remotes/origin/%gitBranch%"
if errorlevel 1 (
    echo ERROR: origin/%gitBranch% is not a known remote branch. Fetch origin and try again.
    pause
    goto menu
)
echo.
echo This will fast-forward the CURRENT branch from origin/%gitBranch% (no branch switch).
set "gitConfirm="
set /p gitConfirm="Continue? [y/N]: "
if /i not "%gitConfirm%"=="y" goto menu
git pull --ff-only origin "%gitBranch%"
pause
goto menu

:git_push_current
call :check_git
if errorlevel 1 goto menu
for /f "delims=" %%B in ('git branch --show-current') do set "gitCurrentBranch=%%B"
if not defined gitCurrentBranch (
    echo ERROR: Detached HEAD; cannot determine a branch to push.
    pause
    goto menu
)
echo Pushing current branch: %gitCurrentBranch%
set "gitConfirm="
set /p gitConfirm="Push to origin? [y/N]: "
if /i not "%gitConfirm%"=="y" goto menu
git push origin "%gitCurrentBranch%"
pause
goto menu

:git_log
call :check_git
if errorlevel 1 goto menu
git log -10 --oneline --decorate
pause
goto menu

:git_diff
call :check_git
if errorlevel 1 goto menu
git diff --stat
git diff --
pause
goto menu

:check_git
where git >nul 2>nul
if errorlevel 1 (
    echo ERROR: Git was not found in PATH.
    pause
    exit /b 1
)
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
    echo ERROR: Current directory is not inside a Git repository.
    pause
    exit /b 1
)
exit /b 0

:load_dev_config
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
