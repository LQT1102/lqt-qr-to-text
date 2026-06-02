@echo off
cd /d "%~dp0"

echo Kiem tra Node.js...
node -v >nul 2>&1
if errorlevel 1 (
  echo [LOI] Chua cai Node.js! Tai tai: https://nodejs.org
  pause
  exit /b
)

echo Giai phong port 5050...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5050 "') do (
  taskkill /PID %%a /F >nul 2>&1
)

echo Cai thu vien...
call npm install --silent

echo.
echo Khoi dong server tai http://localhost:5050
echo Nhan Ctrl+C de dung server
echo.

start "" http://localhost:5050
node app.js