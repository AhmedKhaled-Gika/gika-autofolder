@echo off
setlocal
cd /d "%~dp0"

set "SRC=C:\Users\ahmed\Documents\Default Project\Premiere Auto Bins"

echo Syncing latest files...
copy /Y "%SRC\release\version.json" "version.json" >nul
copy /Y "%SRC\release\licenses.json" "licenses.json" >nul
copy /Y "%SRC\com.ahmed.autofolders.panel\index.html" "index.html" >nul
copy /Y "%SRC\com.ahmed.autofolders.panel\js\config.js" "config.js" >nul
copy /Y "%SRC\com.ahmed.autofolders.panel\js\gika-online.js" "gika-online.js" >nul
copy /Y "%SRC\com.ahmed.autofolders.panel\js\main.js" "main.js" >nul
copy /Y "%SRC\com.ahmed.autofolders.panel\jsx\host.jsx" "host.jsx" >nul
copy /Y "%SRC\com.ahmed.autofolders.panel\CSXS\manifest.xml" "manifest.xml" >nul

for /f "tokens=1-3 delims=/ " %%a in ('date /t') do set STAMP=%%c-%%b-%%a
git add .
git -c user.name="AhmedKhaled-Gika" -c user.email="ahmed@example.com" commit -m "update %STAMP%"
git push origin main

echo.
echo Done. Users get the update on next Premiere launch.
pause
