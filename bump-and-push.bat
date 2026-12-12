@echo off
setlocal
cd /d "%~dp0"
set /p VER=New version (e.g. 0.7.22): 
if "%VER%"=="" (
  echo No version entered.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0bump.ps1" -Version "%VER%"
call "%~dp0push.bat"
