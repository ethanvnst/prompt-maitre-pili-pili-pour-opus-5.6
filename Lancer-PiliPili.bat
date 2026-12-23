@echo off
setlocal EnableExtensions
title Pili Pili - laisse cette fenetre ouverte
cd /d "%~dp0"

if not exist "dist\serveur.cjs" (
  if not exist "package.json" goto pas_extrait
)

rem --- 1. Node deja installe et assez recent ?
set "NODE="
where node >nul 2>nul
if not errorlevel 1 (
  node -e "process.exit(Number(process.versions.node.split('.')[0])>=20?0:1)" >nul 2>nul
  if not errorlevel 1 set "NODE=node"
)
if defined NODE goto pret

rem --- 2. Sinon, copie portable officielle rangee dans le dossier "runtime" (rien n'est installe)
if exist "runtime\node.exe" (
  set "NODE=runtime\node.exe"
  goto pret
)
set "VERSION=v22.24.0"
set "ARCHI=win-x64"
set "SOMME=f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" (
  set "ARCHI=win-arm64"
  set "SOMME=9f698fb1ce34f5441dda74f36bc1cc3a8ccc0b602117db17fc6c96544d6ed0ac"
)
echo.
echo   Premiere fois sur ce PC : telechargement du moteur Node.js (environ 85 Mo)...
echo   Il faut internet maintenant, mais plus ensuite.
echo.
if not exist "runtime" mkdir "runtime"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/%VERSION%/%ARCHI%/node.exe' -OutFile 'runtime\node.tmp'; if ((Get-FileHash 'runtime\node.tmp' -Algorithm SHA256).Hash -ne '%SOMME%') { throw 'fichier corrompu' }; Move-Item -Force 'runtime\node.tmp' 'runtime\node.exe'"
if errorlevel 1 goto echec_node
set "NODE=runtime\node.exe"

:pret
if exist "dist\serveur.cjs" goto lancer
echo.
echo   Construction du jeu (1 a 2 minutes, une seule fois)...
where npm >nul 2>nul
if errorlevel 1 goto echec_npm
call npm install --no-fund --no-audit
if errorlevel 1 goto echec_npm
call npm run build
if errorlevel 1 goto echec_npm

:lancer
echo.
echo   Si Windows demande l'autorisation reseau : coche "Reseaux prives" puis "Autoriser".
"%NODE%" "dist\serveur.cjs"
echo.
echo   Le jeu est arrete.
pause
exit /b 0

:pas_extrait
echo.
echo   Le dossier n'est pas complet.
echo   Fais un clic droit sur le fichier ZIP, choisis "Extraire tout", puis relance ce fichier
echo   depuis le dossier extrait.
echo.
pause
exit /b 1

:echec_node
echo.
echo   Le telechargement de Node.js a echoue. Verifie internet et relance,
echo   ou installe la version LTS depuis https://nodejs.org puis relance ce fichier.
echo.
pause
exit /b 1

:echec_npm
echo.
echo   La construction a echoue. Installe la version LTS de https://nodejs.org puis relance.
echo.
pause
exit /b 1
