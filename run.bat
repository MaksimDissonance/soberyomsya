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

rem Если «Соберёмся» уже запущен — не поднимаем второй сервер (Next.js не даст
rem запустить два dev-сервера в одной папке), а просто открываем работающий сайт.
set "EXISTING_URL="
for /f "usebackq delims=" %%U in (`node scripts\find-running.mjs`) do set "EXISTING_URL=%%U"
if defined EXISTING_URL (
  echo.
  echo «Соберёмся» уже запущен: %EXISTING_URL%
  echo Открываю его в браузере — второй сервер запускать не нужно.
  echo Если сайт не открылся, скопируйте адрес выше в браузер.
  echo.
  start "" "%EXISTING_URL%"
  ping -n 4 127.0.0.1 >nul
  exit /b 0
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
echo Адрес сайта появится ниже, браузер откроется автоматически после готовности сервера.
echo Свободный порт выбирается из диапазона 3000–3010, если 3000 занят другим приложением.
echo Для телефона отсканируйте QR-код в этом окне. Остановить сервер — Ctrl+C.
echo.

set "OPEN_BROWSER=1"
call npm run dev:mobile
set "DEV_EXIT=%ERRORLEVEL%"
echo.
if not "%DEV_EXIT%"=="0" (
  echo Сервер завершился с ошибкой ^(код %DEV_EXIT%^). Посмотрите сообщения выше.
) else (
  echo Сервер остановлен.
)
pause
endlocal
