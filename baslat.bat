@echo off
rem kare'yi Windows'ta baslatir: cift tiklayinca gerekenleri kurar, derler ve tarayicida acar.
rem Gereken tek sey Node.js 20 ya da ustu (https://nodejs.org). Pencere acik kaldikca kare calisir.
rem cmd kod sayfasi yuzunden bu dosyada yalnizca ASCII karakterler kullanilir.
setlocal
cd /d "%~dp0"
title kare
set "URL=http://localhost:4173/"

where node >nul 2>nul
if errorlevel 1 (
  echo kare needs Node.js 20 or later. The download page is opening now:
  echo install the LTS version, then double-click baslat.bat again.
  start "" "https://nodejs.org/"
  pause
  exit /b 1
)
for /f "delims=" %%v in ('node -p "process.versions.node.split('.')[0]"') do set "NODE_MAJOR=%%v"
if %NODE_MAJOR% LSS 20 (
  echo kare needs Node.js 20 or later; this computer has Node.js %NODE_MAJOR%.
  echo The download page is opening now: install the LTS version, then try again.
  start "" "https://nodejs.org/"
  pause
  exit /b 1
)

rem kare zaten calisiyorsa yalnizca tarayicida ac.
curl -s -o nul "%URL%" >nul 2>nul
if not errorlevel 1 (
  echo kare is already running. Opening it in the browser...
  if not defined KARE_NO_OPEN start "" "%URL%"
  exit /b 0
)

set "PNPM=pnpm"
where pnpm >nul 2>nul
if errorlevel 1 set "PNPM=npx --yes pnpm@9.15.0"

rem Surum degisince (ilk acilis ya da guncelleme) bagimliliklar kurulur ve uygulama derlenir.
node -e "const fs=require('fs');const v=require('./package.json').version;let m='';try{m=fs.readFileSync('packages/app/dist/.kare-version','utf8')}catch{};process.exit(m===v?0:1)"
if errorlevel 1 (
  echo Preparing kare. The first time this takes a few minutes...
  call %PNPM% install --frozen-lockfile
  if errorlevel 1 goto failed
  call %PNPM% --filter @kare/app build
  if errorlevel 1 goto failed
  node -e "require('fs').writeFileSync('packages/app/dist/.kare-version',require('./package.json').version)"
)

echo.
echo kare is starting at %URL%
echo Keep this window open while you use kare. Close it to stop kare.
echo.
if defined KARE_NO_OPEN (
  call %PNPM% --filter @kare/app preview --port 4173 --strictPort
) else (
  call %PNPM% --filter @kare/app preview --port 4173 --strictPort --open
)
exit /b 0

:failed
echo.
echo kare could not be prepared. See the messages above; check the internet connection and
echo try again. Help: docs\guide\troubleshooting.md
pause
exit /b 1
