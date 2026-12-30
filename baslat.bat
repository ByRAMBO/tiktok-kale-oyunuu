@echo off
chcp 65001 >nul
title Kale Savasi - Baslatici
cd /d "%~dp0"

echo [1/3] Node bagimliliklari kontrol ediliyor...
if not exist "node_modules" (
  call npm install
  if errorlevel 1 (
    echo [HATA] npm install basarisiz oldu.
    pause
    exit /b 1
  )
)

echo [2/3] TikTok Bridge (ws://localhost:8081) baslatiliyor...
start "TikTok Bridge" cmd /k "cd /d ""%~dp0"" && npm run bridge"

echo [3/3] Yerel oyun sunucusu (http://localhost:8080) baslatiliyor...
where python >nul 2>nul
if %errorlevel%==0 (
  start "Kale Savasi Web" cmd /k "cd /d ""%~dp0"" && python -m http.server 8080"
) else (
  start "Kale Savasi Web" cmd /k "cd /d ""%~dp0"" && npx --yes serve -l 8080 ."
)

timeout /t 2 /nobreak >nul
start "" "http://localhost:8080"

echo Hazir! Pencereyi kapatabilirsin.
exit /b 0
