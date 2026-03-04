@echo off
echo Bizim Market - Online Baglanti Baslatiliyor...
echo.
echo 1. Sunucu baslatiliyor...
start "Bizim Market Server" cmd /k "npm run dev"
timeout /t 5 /nobreak >nul
echo.
echo 2. Tunnel aciliyor...
echo.
npx localtunnel --port 3000
