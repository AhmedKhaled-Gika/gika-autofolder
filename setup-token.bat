@echo off
setlocal
cd /d "%~dp0"

echo ==========================================================
echo  Gika Auto_Folder - GitHub token setup (once only)
echo ==========================================================
echo.
echo 1. Open: https://github.com/settings/personal-access-tokens/new
echo 2. Confirm access (sudo mode) via your email.
echo 3. Create a token with Contents:write on repo gika-autofolder.
echo 4. Paste the token into token.txt in this folder and save it.
echo.
if not exist token.txt (
  echo token.txt NOT FOUND. Create it first, then run this again.
  pause
  exit /b 1
)

set /p TOKEN=<token.txt
if "%TOKEN%"=="" (
  echo token.txt is empty.
  pause
  exit /b 1
)

git remote set-url origin "https://%TOKEN%@github.com/AhmedKhaled-Gika/gika-autofolder.git"
echo.
echo Token saved in git remote. You can now use push.bat
echo DELETE token.txt after setup if you want.
pause
