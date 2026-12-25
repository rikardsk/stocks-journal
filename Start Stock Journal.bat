@echo off
title Stock Journal
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing dependencies for the first time...
  call npm.cmd install
)

echo Starting Stock Journal...
echo Opening http://localhost:5173 in your browser shortly...
echo Keep this window open while using the app. Press Ctrl+C to stop.
echo.

:: Wait 3 seconds for Vite to start, then open the default browser
start "" /b cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:5173"

:: Run the API and frontend dev server
call npm.cmd run dev
pause
