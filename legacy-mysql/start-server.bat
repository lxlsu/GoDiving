@echo off
setlocal
cd /d "%~dp0server"

if not exist "node_modules" goto install
if not exist ".env" goto no_env
goto run

:install
echo Installing backend dependencies...
call npm install
if errorlevel 1 goto install_failed

:no_env
if not exist ".env" (
  echo [ERROR] server\.env was not found. See README.md.
  pause
  exit /b 1
)

:run
echo ============================================================
echo   Dive Log API
echo   Health: http://127.0.0.1:3000/api/health
echo   Close this window to stop the server.
echo ============================================================
echo.
call npm start
pause
exit /b 0

:install_failed
echo [ERROR] npm install failed.
pause
exit /b 1
