@echo off
echo ================================
echo  P2P File Transfer Application
echo ================================
echo.
echo Starting signaling server and application...
echo.
echo Press Ctrl+C to stop both processes
echo.

start "Signaling Server" cmd /k "npm run server"
timeout /t 2 /nobreak >nul
start "P2P File Transfer App" cmd /k "npm start"

echo.
echo Both processes have been started in separate windows.
echo Close this window to keep them running, or press Ctrl+C to stop.
pause
