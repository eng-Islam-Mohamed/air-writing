@echo off
title Air Writing
cd /d "%~dp0"
set "NODE=node"
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
"%NODE%" --version >nul 2>&1
if errorlevel 1 (
  echo Air Writing needs Node.js. Install it from https://nodejs.org, then open this file again.
  echo.
  pause
  exit /b 1
)
"%NODE%" server.js --open
echo.
pause
