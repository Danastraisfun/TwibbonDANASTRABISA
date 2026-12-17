@echo off
title Pra Hall of Fame 2026 - Twibbon Studio
echo Menjalankan server lokal Pra Hall of Fame 2026 Twibbon Studio...
start "" http://127.0.0.1:4173/
node "%~dp0scripts\dev-server.mjs"
pause
