@echo off
chcp 65001 >nul
title The мясо
cd /d "%~dp0web"

where node >nul 2>nul || (
  echo Не найден Node.js. Установите Node.js 24 или новее: https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo Первый запуск: устанавливаю зависимости...
  call npm install || (pause & exit /b 1)
)

echo Сайт откроется по адресу http://127.0.0.1:8787  (закрыть - Ctrl+C)
start "" cmd /c "timeout /t 4 >nul & start http://127.0.0.1:8787"
call npm start
pause
