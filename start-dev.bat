@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 exit /b 1

if /i "%~1"=="--start-service" goto start_service

where.exe cloudflared >nul 2>nul
if errorlevel 1 (
    echo cloudflared was not found on PATH.
    echo Install cloudflared or add it to PATH, then run this launcher again.
    pause
    exit /b 1
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-dev.ps1"
if errorlevel 1 (
    echo Start cancelled or failed.
    pause
    exit /b 1
)

where.exe wt.exe >nul 2>nul
if errorlevel 1 goto separate_windows

echo Opening Cloudflare Tunnel and ClickUp service tabs in Windows Terminal...
wt.exe -w new new-tab -d "%CD%" --title "Cloudflare Tunnel" --suppressApplicationTitle --tabColor "#FA4616" cmd.exe /d /k node scripts\sync-dev-webhook.js ; new-tab -d "%CD%" --title "ClickUp Dev Service" --suppressApplicationTitle --tabColor "#0021A5" cmd.exe /d /k start-dev.bat --start-service
if errorlevel 1 (
    echo Could not open the Windows Terminal tabs.
    pause
    exit /b 1
)
exit /b 0

:separate_windows
echo Windows Terminal not found. Starting in separate consoles without colored tabs.
start "ClickUp Cloudflare Tunnel" cmd.exe /k "node scripts\sync-dev-webhook.js"
if errorlevel 1 (
    echo Could not open the Cloudflare Tunnel window.
    pause
    exit /b 1
)

:start_service
echo Waiting 5 seconds before starting the ClickUp service...
powershell.exe -NoProfile -Command "Start-Sleep -Seconds 5"
if errorlevel 1 (
    echo Startup delay failed; the service was not started.
    pause
    exit /b 1
)

call npm.cmd run dev
if errorlevel 1 (
    pause
    exit /b 1
)
