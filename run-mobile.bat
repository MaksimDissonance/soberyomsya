@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0mobile"
title Соберёмся — приложение (Expo)

where node >nul 2>&1
if errorlevel 1 (
  echo [Ошибка] Node.js не найден. Установите Node.js 22+ с https://nodejs.org.
  pause
  exit /b 1
)

if not exist "node_modules\expo\package.json" (
  echo Устанавливаем зависимости приложения ^(это нужно только в первый раз^)...
  call npm install
  if errorlevel 1 (
    echo [Ошибка] Не удалось установить зависимости.
    pause
    exit /b 1
  )
)

echo.
echo Сначала запустите сайт и API: run.bat в корне проекта ^(порт 3000^).
echo Сейчас откроется Expo: отсканируйте QR-код в приложении Expo Go на телефоне.
echo Телефон и компьютер должны быть в одной Wi-Fi сети.
echo Остановить — Ctrl+C.
echo.

call npx expo start
echo.
echo Expo остановлен.
pause
endlocal
