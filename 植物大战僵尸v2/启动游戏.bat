@echo off
chcp 65001 >nul
title 植物大战僵尸 v2
cd /d "%~dp0"
rem 纯静态页面，直接用浏览器打开本地文件即可，不依赖本地服务器
start "" "%~dp0index.html"
