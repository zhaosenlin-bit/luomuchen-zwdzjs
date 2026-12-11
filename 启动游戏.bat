@echo off
cd /d "%~dp0"
title Plants vs Zombies - Local Server
echo Starting the game...
node tools\serve.mjs
echo.
echo Server stopped. Press any key to close this window.
pause >nul