@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Соберёмся — локальный запуск

where node >nul 2>&1
if errorlevel 1 (
  echo [Ошибка] Node.js не найден. Установите Node.js 22+ с https://nodejs.org и запустите run.bat снова.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [Ошибка] npm не найден. Переустановите Node.js с npm.
  pause
  exit /b 1
)

if not exist "node_modules\next\package.json" (
  echo Устанавливаем зависимости ^(это нужно только при первом запуске^)...
  call npm install
  if errorlevel 1 (
    echo [Ошибка] Не удалось установить зависимости.
    pause
    exit /b 1
  )
)

if not exist "data\app.db" (
  echo Готовим демо-данные для первого запуска...
  call npm run seed
  if errorlevel 1 (
    echo [Предупреждение] Не удалось создать демо-данные. Сервер запустится с пустой афишей.
  )
)

echo.
echo Запускаем «Соберёмся»...
echo На компьютере откроется адрес http://localhost:3000 ^(или следующий свободный порт 3001–3010^).
echo Для телефона отсканируйте QR-код в этом окне. Остановить сервер — Ctrl+C.
echo.

call npm run dev:mobile
echo.
echo Сервер остановлен.
pause
endlocal
