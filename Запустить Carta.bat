@echo off
chcp 65001 >nul
title Carta — Карточный Дом
cd /d "%~dp0"
echo Запуск Carta — Карточного Дома...
start "" "http://localhost:5179"
call npm run dev
