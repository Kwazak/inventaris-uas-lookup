@echo off
echo ========================================
echo Starting Backend with Auto-Reload
echo ========================================
echo.
echo Backend akan otomatis restart setiap kali ada perubahan file di folder src/
echo Tekan Ctrl+C untuk menghentikan
echo.
echo ========================================
echo.

cd /d "%~dp0"
npm run dev
