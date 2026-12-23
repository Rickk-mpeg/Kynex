@echo off
setlocal
cd /d "%~dp0"
title KYNEX 0.3 - Android
where node >nul 2>nul || goto node
node -e "process.exit(Number(process.versions.node.split('.')[0])===24?0:1)" || goto node
if not exist "node_modules\.bin\expo.cmd" (
 echo Preparando a primeira abertura. Aguarde...
 call npm ci --no-audit --no-fund
 if errorlevel 1 goto fail
)
echo Conecte o Android ao mesmo Wi-Fi privado e leia o QR pelo Expo Go.
echo Deixe esta janela aberta durante o uso.
call npm run demo
if errorlevel 1 goto fail
exit /b 0
:node
echo Instale Node.js 24 em https://nodejs.org/ e abra novamente.
pause
exit /b 1
:fail
echo Nao foi possivel iniciar. Confira o erro acima.
pause
exit /b 1
