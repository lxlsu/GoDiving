@echo off
setlocal
cd /d "%~dp0"

set "MYSQL_EXE=C:\Program Files\MySQL\MySQL Server 26.10\bin\mysql.exe"
set "MYSQL_HOST=127.0.0.1"
set "MYSQL_PORT=3307"

if not exist "%MYSQL_EXE%" goto no_client

echo ============================================================
echo   Dive Log - MySQL setup
echo ============================================================
echo.
echo Client: %MYSQL_EXE%
echo Server: %MYSQL_HOST%:%MYSQL_PORT%
echo.
echo You will be asked for the MySQL root password twice.
echo.
echo [1/2] Importing dive_log schema...
"%MYSQL_EXE%" -h %MYSQL_HOST% -P %MYSQL_PORT% --default-character-set=utf8mb4 -u root -p < "%~dp0server\sql\schema.sql"
if errorlevel 1 goto schema_failed

echo.
echo [2/2] Creating dive_app account...
"%MYSQL_EXE%" -h %MYSQL_HOST% -P %MYSQL_PORT% --default-character-set=utf8mb4 -u root -p < "%~dp0server\sql\create-local-user.sql"
if errorlevel 1 goto user_failed

echo.
echo ============================================================
echo   Setup complete
echo ============================================================
echo   Database: dive_log
echo   User:     dive_app
echo   Password: DiveLog_2026@App
echo   Port:     %MYSQL_PORT%
echo.
echo   Next: double-click start-server.bat
echo ============================================================
pause
exit /b 0

:no_client
echo [ERROR] mysql.exe was not found:
echo   %MYSQL_EXE%
echo Edit MYSQL_EXE in this file if MySQL is installed elsewhere.
pause
exit /b 1

:schema_failed
echo.
echo [ERROR] schema.sql failed. Check the root password and MySQL port.
pause
exit /b 1

:user_failed
echo.
echo [ERROR] Creating dive_app failed. Check root password and password policy.
pause
exit /b 1
