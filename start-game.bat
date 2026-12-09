@echo off
"%SystemRoot%\System32\chcp.com" 65001 >nul 2>nul
title QAQPA — запуск игры
cd /d "%~dp0"

where node >/dev/null 2>nul
if errorlevel 1 (
  echo [!] Не найден Node.js. Установите его с https://nodejs.org ^(версия LTS^) и запустите этот файл снова.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Первый запуск: устанавливаю зависимости, это займёт 1-2 минуты...
  call npm install
  if errorlevel 1 (
    echo [!] Не удалось установить зависимости. Проверьте интернет.
    pause
    exit /b 1
  )
)

echo.
echo  QAQPA запускается. Браузер откроется сам: http://localhost:5173
echo  Камера работает только по этому адресу ^(localhost^).
echo  Чтобы остановить игру, закройте это окно.
echo.
call npm run dev -- --open --port 5173 --bypass-lock
pause
